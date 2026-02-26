const { GoogleSpreadsheet } = require("google-spreadsheet");
const { JWT } = require("google-auth-library");
const XLSX  = require("xlsx");

module.exports = async function handler(req, res) {
  // Simple secret key check so only you can download
  const secret = req.query.secret;
  if (!secret || secret !== process.env.EXPORT_SECRET) {
    return res.status(401).json({ ok: false, error: "Unauthorized. Add ?secret=YOUR_SECRET to the URL." });
  }

  try {
    const auth = new JWT({
      email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      key:   process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n"),
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });

    const doc = new GoogleSpreadsheet(process.env.GOOGLE_SHEET_ID, auth);
    await doc.loadInfo();
    const sheet = doc.sheetsByIndex[0];
    const rows  = await sheet.getRows();

    // Build Excel data
    const data = [
      ["#", "Name", "SZABIST Email", "WhatsApp", "Joined At"], // header row
      ...rows.map((r, i) => [
        i + 1,
        r.get("Name")          || "",
        r.get("SZABIST Email") || "",
        r.get("WhatsApp")      || "",
        r.get("Joined At")     || "",
      ]),
    ];

    const wb  = XLSX.utils.book_new();
    const ws  = XLSX.utils.aoa_to_sheet(data);

    // Column widths
    ws["!cols"] = [
      { wch: 4  },  // #
      { wch: 24 },  // Name
      { wch: 34 },  // Email
      { wch: 20 },  // WhatsApp
      { wch: 22 },  // Joined At
    ];

    XLSX.utils.book_append_sheet(wb, ws, "PinkyPonky Members");
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    const filename = `PinkyPonky_Members_${new Date().toISOString().slice(0,10)}.xlsx`;
    res.setHeader("Content-Type",        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    return res.status(200).send(buffer);

  } catch (err) {
    console.error("Export error:", err.message);
    return res.status(500).json({ ok: false, error: "Export failed." });
  }
};
