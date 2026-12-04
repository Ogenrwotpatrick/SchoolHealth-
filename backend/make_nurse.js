const bcrypt = require("bcrypt");
const pool = require("./db");
(async function(){
  try {
    const h = await bcrypt.hash("nurse123", 12);
    const [rows] = await pool.execute("SELECT user_id FROM users WHERE username = ?", ["nurse"]);
    if (rows.length > 0) {
      await pool.execute("UPDATE users SET password_hash=?, full_name=?, role=?, is_active=1, email=? WHERE username=?", [h, "School Nurse", "School Nurse", "nurse@school.ac.ug", "nurse"]);
      console.log("updated");
    } else {
      await pool.execute("INSERT INTO users (username,password_hash,full_name,role,is_active,email) VALUES (?,?,?,?,1,?)", ["nurse", h, "School Nurse", "School Nurse", "nurse@school.ac.ug"]);
      console.log("created");
    }
    process.exit(0);
  } catch(e) {
    console.log("err:" + e.message);
    process.exit(1);
  }
})();
