// Fails the build if a file that git would commit holds something that must
// never be public: rulebook text files, personal email addresses or local
// machine paths. Extra private words can be listed, one per line, in a file
// outside the repository named by WFRP_PRIVATE_MARKERS (it is never committed).
const fs = require("fs");
const path = require("path");
const {execSync} = require("child_process");

const root = path.join(__dirname, "..");
let files;
try {
    // Tracked files plus new files not ignored by .gitignore.
    files = execSync("git ls-files --cached --others --exclude-standard", {cwd: root}).toString().split("\n").filter(Boolean);
} catch (e) {
    console.log("check-private: not a git checkout, skipped");
    process.exit(0);
}

const skip = new Set(["package-lock.json", "scripts/check-private.js"]);
const allowedEmail = /(@users\.noreply\.github\.com|noreply@anthropic\.com|@example\.(com|org))$/i;
const rules = [
    [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "email address", m => !allowedEmail.test(m)],
    [/\/run\/media\/|\/home\/[a-z][\w-]*\/|[A-Z]:\\Users\\/g, "local path"],
];
const markerFile = process.env.WFRP_PRIVATE_MARKERS;
if (markerFile && fs.existsSync(markerFile)) {
    fs.readFileSync(markerFile, "utf8").split("\n").map(s => s.trim()).filter(s => s && !s.startsWith("#"))
        .forEach(word => rules.push([new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "private marker"]));
}

const problems = [];
for (const file of files) {
    if (skip.has(file) || file.startsWith("node_modules/")) continue;
    if (/\.(pdf|txt)$/i.test(file) || file.startsWith("build/")) { problems.push(`${file}: rulebook PDF, text or private build file`); continue; }
    const full = path.join(root, file);
    if (!fs.existsSync(full) || fs.statSync(full).size > 5e6) continue;
    const text = fs.readFileSync(full, "utf8");
    if (text.includes("\u0000")) continue; // binary
    for (const [re, label, keep = () => true] of rules) {
        for (const m of text.matchAll(re)) if (keep(m[0])) problems.push(`${file}: ${label} "${m[0]}"`);
    }
}
if (problems.length) {
    console.error("check-private: these must not be committed to a public repository:\n  " + problems.join("\n  "));
    process.exit(1);
}
console.log(`check-private passed: ${files.length} files${markerFile ? ", with the private marker list" : ""}`);
