import inquirer from "inquirer";
import chalk from "chalk";
import fs from "fs-extra";
import dayjs from "dayjs";
import simpleGit from "simple-git";

// === CONFIG GITHUB ===
const GITHUB_TOKEN = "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"; // isi token github
const GITHUB_USER = "BalzyOffc";   // isi username github
const GITHUB_REPO = "Database";       // isi repo github
const GITHUB_BRANCH = "main";
const GITHUB_PATH = "bot.json"; // file di repo

// === Local DB ===
const DB_USER = "user.json";
const DB_ADMIN = "admin.json";
const DB_OWNER = "owner.json";

const git = simpleGit();

// === Helper ===
const loadJSON = (file) => fs.existsSync(file) ? fs.readJSONSync(file) : [];
const saveJSON = (file, data) => fs.writeJSONSync(file, data, { spaces: 2 });

function addAccount(role, name, duration) {
  const file = role === "user" ? DB_USER : role === "admin" ? DB_ADMIN : DB_OWNER;
  let db = loadJSON(file);
  const expire = dayjs().add(parseInt(duration), duration.includes("d") ? "day" : "month").toISOString();
  db.push({ name, expire });
  saveJSON(file, db);
}

function checkAccount(role, name) {
  const file = role === "user" ? DB_USER : role === "admin" ? DB_ADMIN : DB_OWNER;
  let db = loadJSON(file);
  return db.find((u) => u.name === name && dayjs().isBefore(u.expire));
}

// === GitHub Token Sync ===
async function fetchTokens() {
  await git.clone(`https://${GITHUB_TOKEN}@github.com/${GITHUB_USER}/${GITHUB_REPO}.git`, "repo", { "--depth": 1 }).catch(() => {});
  let tokens = [];
  const path = `repo/${GITHUB_PATH}`;
  if (fs.existsSync(path)) {
    tokens = fs.readJSONSync(path);
  }
  return tokens;
}

async function updateTokens(tokens) {
  const path = `repo/${GITHUB_PATH}`;
  fs.writeJSONSync(path, tokens, { spaces: 2 });
  await git.cwd("repo").add(".").commit("update tokens").push("origin", GITHUB_BRANCH);
  return true;
}

// === Login ===
async function login() {
  const { username, role } = await inquirer.prompt([
    { name: "username", message: "Masukkan Username:" },
    { name: "role", type: "list", choices: ["user", "admin", "owner"] },
  ]);

  if (!checkAccount(role, username)) {
    console.log(chalk.red("❌ Akses ditolak atau akun expired!"));
    process.exit(0);
  }

  console.log(chalk.green(`✅ Selamat datang ${username} sebagai ${role}`));
  dashboard(role, username);
}

// === Dashboard ===
async function dashboard(role, username) {
  while (true) {
    console.log(chalk.cyan(`\n📌 Dashboard (${username} - ${role})`));
    let menu = ["Keluar"];
    if (role === "user") menu = ["Tambah Token", "Keluar"];
    if (role === "admin") menu = ["Tambah Token", "Hapus Token", "Keluar"];
    if (role === "owner") menu = ["Tambah Token", "Hapus Token", "Lihat Token", "Tambah Akun", "Keluar"];

    const { pilih } = await inquirer.prompt([{ name: "pilih", type: "list", message: "Pilih menu:", choices: menu }]);

    if (pilih === "Keluar") break;
    if (pilih === "Tambah Token") {
      const { token } = await inquirer.prompt([{ name: "token", message: "Masukkan token baru:" }]);
      let tokens = await fetchTokens();
      tokens.push(token);
      await updateTokens(tokens);
      console.log(chalk.green("✅ Token berhasil ditambahkan!"));
    }
    if (pilih === "Hapus Token") {
      let tokens = await fetchTokens();
      const { token } = await inquirer.prompt([{ name: "token", type: "list", choices: tokens }]);
      tokens = tokens.filter((t) => t !== token);
      await updateTokens(tokens);
      console.log(chalk.green("✅ Token berhasil dihapus!"));
    }
    if (pilih === "Lihat Token") {
      const tokens = await fetchTokens();
      console.log(chalk.yellow(`📜 Tokens: \n${tokens.join("\n")}`));
    }
    if (pilih === "Tambah Akun") {
      const { roleAdd, name, duration } = await inquirer.prompt([
        { name: "roleAdd", type: "list", choices: ["user", "admin", "owner"] },
        { name: "name", message: "Masukkan username:" },
        { name: "duration", message: "Durasi (misal 30d / 1m):" },
      ]);
      addAccount(roleAdd, name, duration);
      console.log(chalk.green(`✅ Akun ${roleAdd} ${name} berhasil dibuat`));
    }
  }
}

login();
