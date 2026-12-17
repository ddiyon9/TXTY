
import express from "express";
import session from "express-session";
import SQLiteStoreFactory from "connect-sqlite3";
import Database from "better-sqlite3";
import helmet from "helmet";
import multer from "multer";
import { parse } from "csv-parse/sync";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET;
if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
  console.error("Set ADMIN_PASSWORD (at least 12 characters) in environment variables.");
  process.exit(1);
}
if (!SESSION_SECRET || SESSION_SECRET.length < 32) {
  console.error("Set SESSION_SECRET (at least 32 characters) in environment variables.");
  process.exit(1);
}
const dataDir = process.env.DATA_DIR || path.join(__dirname, "data");
const uploadDir = path.join(dataDir, "uploads");
fs.mkdirSync(uploadDir, { recursive: true });
const db = new Database(path.join(dataDir, "app.sqlite"));
db.pragma("journal_mode = WAL");
db.exec(`
  CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`);
const getSetting = db.prepare("SELECT value FROM settings WHERE key=?");
const setSetting = db.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value");
const defaults = {
  bannerTitle: "같이 읽고 싶은 이야기",
  bannerSubtitle: "텍스티의 책을 읽고, 나만의 독서 기록을 남겨보세요.",
  bannerImage: "/txty-logo.png",
  primary: "#004098",
  accent: "#FDD108",
  secondary: "#005EAD"
};
for (const [k,v] of Object.entries(defaults)) if (!getSetting.get(k)) setSetting.run(k, String(v));

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(express.json({limit:"1mb"}));
const SQLiteStore = SQLiteStoreFactory(session);
app.use(session({
  store: new SQLiteStore({ db: "sessions.sqlite", dir: dataDir }),
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  name: "txty_admin_session",
  cookie: { httpOnly:true, sameSite:"strict", secure: process.env.NODE_ENV === "production", maxAge: 8*60*60*1000 }
}));
app.use("/uploads", express.static(uploadDir, { maxAge:"1d" }));
app.use(express.static(path.join(__dirname,"public")));

const settings = () => Object.fromEntries(Object.keys(defaults).map(k => [k, getSetting.get(k)?.value ?? defaults[k]]));
const requireAdmin = (req,res,next) => req.session?.isAdmin ? next() : res.status(401).json({error:"인증이 필요합니다."});

app.get("/health", (_req,res) => res.status(200).json({ok:true}));
app.get("/api/settings", (req,res) => res.json(settings()));
app.get("/api/books", async (req,res) => {
  try {
    let csv = "";
    if (process.env.SHEET_CSV_URL) {
      const response = await fetch(process.env.SHEET_CSV_URL, { signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error("Google Sheets CSV fetch failed");
      csv = await response.text();
    } else {
      csv = fs.readFileSync(path.join(__dirname,"data/books.csv"),"utf8");
    }
    const rows = parse(csv.replace(/^\uFEFF/,""), { columns:true, skip_empty_lines:true, relax_column_count:true, bom:true });
    const coverLookup = {"너의답장이되어줄게": "/covers/너의 답장이 되어 줄게.jpg", "금지된아파트": "/covers/금지된 아파트.jpg", "이상한몸들의사정": "/covers/이상한 몸들의 사정.jpg", "편지가게글월": "/covers/편지 가게 글월.jpg", "제": "/covers/제.jpg", "수상한한의원2": "/covers/수상한 한의원2.jpg", "허즈번즈": "/covers/허즈번즈.jpg", "사랑도복원이될까요": "/covers/사랑도 복원이 될까요.jpg", "익명연재": "/covers/익명연재.jpg", "엔딩을통과하는중": "/covers/엔딩을 통과하는 중.jpg", "아카식": "/covers/아카식.jpg", "편지쓰는여자": "/covers/편지 쓰는 여자.jpg", "수상한한의원1": "/covers/수상한 한의원1.jpg", "사라진아내가차려준밥상": "/covers/사라진 아내가 차려 준 밥상.jpg", "우리가사랑한거짓말": "/covers/우리가 사랑한 거짓말.jpg", "난기류": "/covers/난기류.jpg", "암행": "/covers/암행.jpg", "추리의민족": "/covers/추리의 민족.jpg", "모방소녀": "/covers/모방소녀.jpg", "남의타임슬립": "/covers/남의 타임슬립.jpg", "귀야옹씨의조그만상실에관하여": "/covers/귀야옹 씨의 조그만 상실에 관하여.jpg", "당신의잘린손": "/covers/당신의 잘린, 손.jpg", "호러만찬회": "/covers/호러만찬회.jpg", "겹쳐진도서관": "/covers/겹쳐진 도서관.jpg", "없던문": "/covers/없던 문.jpg", "배우자의죽음에관하여": "/covers/배우자의 죽음에 관하여.jpg", "수상한한의원": "/covers/수상한 한의원1.jpg"};
    const normalizeTitle = s => String(s ?? "").normalize("NFC").toLowerCase().replace(/[\s\p{P}\p{S}_]+/gu, "");
    const mapped = rows.map((r,i) => {
      const isbn = String(r.ISBN ?? "").trim();
      const title = String(r["제목"] ?? "").trim();
      return {
        id: isbn || `row-${i}-${title}`,
        date: String(r["출간일"] ?? "").trim(),
        series: String(r["시리즈"] ?? "").trim(),
        genres: String(r["장르"] ?? "").split(/[,，、]/).map(x => x.trim()).filter(Boolean),
        cover: coverLookup[normalizeTitle(title)] || null,
        number: String(r["번호"] ?? "").trim(),
        title,
        price: String(r["정가"] ?? "").trim(),
        isbn
      };
    }).filter(b => b.title && b.title.trim() !== "??" && !String(b.date).includes("??"));
    res.set("Cache-Control","no-store").json({books:mapped, source:process.env.SHEET_CSV_URL ? "sheet":"csv"});
  } catch (e) {
    console.error(e);
    res.status(502).json({error:"도서 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요."});
  }
});

app.post("/api/admin/login", (req,res) => {
  const supplied = String(req.body?.password ?? "");
  const a = Buffer.from(supplied);
  const b = Buffer.from(ADMIN_PASSWORD);
  const valid = a.length === b.length && crypto.timingSafeEqual(a,b);
  if (!valid) return res.status(401).json({error:"암호가 올바르지 않습니다."});
  req.session.isAdmin = true;
  req.session.save(err => err ? res.status(500).json({error:"세션을 저장하지 못했습니다."}) : res.json({ok:true}));
});
app.get("/api/admin/session", (req,res) => res.json({authenticated:!!req.session?.isAdmin}));
app.post("/api/admin/logout", requireAdmin, (req,res) => req.session.destroy(() => res.json({ok:true})));
app.put("/api/admin/settings", requireAdmin, (req,res) => {
  const allowed = ["bannerTitle","bannerSubtitle","bannerImage","primary","accent","secondary"];
  for (const k of allowed) {
    if (typeof req.body?.[k] === "string") setSetting.run(k, req.body[k].slice(0,2000));
  }
  res.json({ok:true,settings:settings()});
});
const storage = multer.diskStorage({
  destination: (_req,_file,cb) => cb(null,uploadDir),
  filename: (_req,file,cb) => cb(null, `${Date.now()}-${crypto.randomBytes(5).toString("hex")}${path.extname(file.originalname).toLowerCase()}`)
});
const upload = multer({storage, limits:{fileSize:5*1024*1024}, fileFilter:(_req,file,cb) => {
  if (/^image\/(png|jpeg|webp|gif)$/.test(file.mimetype)) cb(null,true);
  else cb(new Error("PNG, JPG, WEBP, GIF 이미지만 업로드할 수 있습니다."));
}});
app.post("/api/admin/banner", requireAdmin, upload.single("banner"), (req,res) => {
  if (!req.file) return res.status(400).json({error:"이미지를 선택해 주세요."});
  const url = `/uploads/${req.file.filename}`;
  setSetting.run("bannerImage",url);
  res.json({ok:true,bannerImage:url});
});
app.get("/admin", (_req,res) => res.sendFile(path.join(__dirname,"public/admin.html")));
app.get("*", (_req,res) => res.sendFile(path.join(__dirname,"public/index.html")));
app.listen(PORT, () => console.log(`TXTY Book Checker listening on ${PORT}`));
