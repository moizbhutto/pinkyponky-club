const { GoogleSpreadsheet } = require("google-spreadsheet");
const { JWT } = require("google-auth-library");

// ── Helper: connect to the Google Sheet ───────────────────────
async function getSheet() {
  const auth = new JWT({
    email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    key:   process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  const doc = new GoogleSpreadsheet(process.env.GOOGLE_SHEET_ID, auth);
  await doc.loadInfo();
  let sheet = doc.sheetsByIndex[0];

  // Make sure headers exist on first use
  const rows = await sheet.getRows();
  if (rows.length === 0) {
    await sheet.setHeaderRow(["Name", "SZABIST Email", "WhatsApp", "Joined At"]);
  }

  return sheet;
}

// ── Handler ───────────────────────────────────────────────────
module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin",  "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST")
    return res.status(405).json({ ok: false, error: "Method not allowed" });

  const { name, email, whatsapp } = req.body || {};

  // ── Validation ─────────────────────────────────────────────
  if (!name || name.trim().length < 2)
    return res.status(400).json({ ok: false, error: "Please enter your full name." });

  const szabistReg = /^[^\s@]+@(szabist\.edu\.pk|szabist-isb\.edu\.pk|szabist\.pk)$/i;
  if (!szabistReg.test((email || "").trim()))
    return res.status(400).json({ ok: false, error: "Please use your SZABIST email." });

  if (!whatsapp || !/^\+?[\d\s\-]{8,15}$/.test(whatsapp.trim()))
    return res.status(400).json({ ok: false, error: "Please enter a valid WhatsApp number." });

  // ── Check for duplicate email ──────────────────────────────
  try {
    const sheet     = await getSheet();
    const existing  = await sheet.getRows();
    const duplicate = existing.find(
      r => r.get("SZABIST Email")?.toLowerCase() === email.trim().toLowerCase()
    );
    if (duplicate)
      return res.status(409).json({ ok: false, error: "This email is already registered! 🎉 You're already a member!" });

    // ── Add new member ─────────────────────────────────────
    const joinedAt = new Date().toLocaleString("en-PK", { timeZone: "Asia/Karachi" });
    await sheet.addRow({
      "Name":          name.trim(),
      "SZABIST Email": email.trim().toLowerCase(),
      "WhatsApp":      whatsapp.trim(),
      "Joined At":     joinedAt,
    });

    const totalRows  = await sheet.getRows();
    const totalCount = totalRows.length;

    console.log(`✅ New member: ${name} (${email}) — Total: ${totalCount}`);
    return res.status(200).json({
      ok:    true,
      name:  name.trim(),
      total: totalCount,
      message: `Welcome to PinkyPonky Club, ${name.trim()}! 🦄`,
    });

  } catch (err) {
    console.error("Sheet error:", err.message);
    return res.status(500).json({
      ok:    false,
      error: "Could not save your details. Please try again!",
    });
  }
};
