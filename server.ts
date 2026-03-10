import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("lab.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password TEXT,
    role TEXT,
    display_name TEXT
  );

  CREATE TABLE IF NOT EXISTS shipments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pustu_id INTEGER,
    shipment_date TEXT,
    photo_url TEXT,
    status TEXT DEFAULT 'pending',
    received_at TEXT,
    receiver_name TEXT,
    rejection_reason TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(pustu_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS samples (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shipment_id INTEGER,
    patient_name TEXT,
    lab_number TEXT,
    sample_types TEXT,
    FOREIGN KEY(shipment_id) REFERENCES shipments(id) ON DELETE CASCADE
  );
`);

// Migration: Add rejection_reason to shipments if it doesn't exist
try {
  db.prepare("SELECT rejection_reason FROM shipments LIMIT 1").get();
} catch (e) {
  console.log("Migration: Adding rejection_reason column to shipments table...");
  try {
    db.exec("ALTER TABLE shipments ADD COLUMN rejection_reason TEXT;");
  } catch (err) {
    console.error("Migration failed:", err);
  }
}

// Seed Users if empty
const userCount = db.prepare("SELECT count(*) as count FROM users").get() as { count: number };
if (userCount.count === 0) {
  const insertUser = db.prepare("INSERT INTO users (username, password, role, display_name) VALUES (?, ?, ?, ?)");
  
  // Pustu Users
  insertUser.run("bungur", "pustu123", "pustu", "Pustu Bungur");
  insertUser.run("kenari", "pustu123", "pustu", "Pustu Kenari");
  insertUser.run("kramat", "pustu123", "pustu", "Pustu Kramat");
  insertUser.run("kwitang", "pustu123", "pustu", "Pustu Kwitang");
  insertUser.run("paseban", "pustu123", "pustu", "Pustu Paseban");
  
  // Lab Senen User
  insertUser.run("labsenen", "lab123", "lab", "Lab Puskesmas Senen");
}

// Migration: Ensure 'labsenen' username is used instead of 'senen'
db.prepare("UPDATE users SET username = 'labsenen' WHERE username = 'senen'").run();
// Ensure 'labsenen' exists even if seeding was skipped and update didn't find 'senen'
const checkLabUser = db.prepare("SELECT id FROM users WHERE username = 'labsenen'").get();
if (!checkLabUser) {
  db.prepare("INSERT INTO users (username, password, role, display_name) VALUES (?, ?, ?, ?)").run("labsenen", "lab123", "lab", "Lab Puskesmas Senen");
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  // Auth API
  app.post("/api/login", (req, res) => {
    const { username, password } = req.body;
    console.log(`Login attempt for username: ${username}`);
    const user = db.prepare("SELECT id, username, role, display_name FROM users WHERE username = ? AND password = ?").get(username, password) as any;
    
    if (user) {
      console.log(`Login successful for: ${user.username} (ID: ${user.id})`);
      res.json(user);
    } else {
      console.log(`Login failed for username: ${username}`);
      res.status(401).json({ error: "Username atau password salah" });
    }
  });

  // Samples/Shipments API
  app.post("/api/shipments", (req, res) => {
    const { pustu_id, shipment_date, photo_url, patients } = req.body;
    console.log(`--- New Shipment Request ---`);
    console.log(`Pustu ID: ${pustu_id} (Type: ${typeof pustu_id})`);
    console.log(`Date: ${shipment_date}`);
    console.log(`Patients Count: ${patients?.length}`);
    console.log(`Photo Length: ${photo_url?.length || 0}`);
    
    if (!pustu_id || !patients || patients.length === 0) {
      console.log("Validation failed: Missing pustu_id or patients");
      return res.status(400).json({ error: "Data tidak lengkap" });
    }

    const insertShipment = db.prepare(`
      INSERT INTO shipments (pustu_id, shipment_date, photo_url)
      VALUES (?, ?, ?)
    `);
    
    const insertSample = db.prepare(`
      INSERT INTO samples (shipment_id, patient_name, lab_number, sample_types)
      VALUES (?, ?, ?, ?)
    `);

    const transaction = db.transaction((data) => {
      console.log("Starting database transaction...");
      const info = insertShipment.run(Number(data.pustu_id), data.shipment_date, data.photo_url);
      const shipmentId = info.lastInsertRowid;
      console.log(`Shipment created with ID: ${shipmentId}`);
      
      for (const [index, p] of data.patients.entries()) {
        console.log(`Inserting patient ${index + 1}: ${p.patient_name}`);
        insertSample.run(Number(shipmentId), p.patient_name, p.lab_number, JSON.stringify(p.sample_types));
      }
      return Number(shipmentId);
    });

    try {
      const id = transaction({ pustu_id, shipment_date, photo_url, patients });
      console.log(`Transaction completed successfully. Shipment ID: ${id}`);
      res.json({ id });
    } catch (error) {
      console.error("CRITICAL ERROR in POST /api/shipments:", error);
      res.status(500).json({ 
        error: "Gagal menyimpan pengiriman ke database",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  app.get("/api/shipments", (req, res) => {
    const { role, pustu_id } = req.query;
    console.log(`--- Fetch Shipments Request ---`);
    console.log(`Role: ${role}, Pustu ID: ${pustu_id}`);
    let shipments;
    
    try {
      if (role === 'lab') {
        console.log("Fetching all shipments for Lab...");
        shipments = db.prepare(`
          SELECT s.*, u.display_name as pustu_name 
          FROM shipments s 
          JOIN users u ON s.pustu_id = u.id 
          ORDER BY s.created_at DESC
        `).all();
      } else {
        console.log(`Fetching shipments for Pustu ID: ${pustu_id}...`);
        shipments = db.prepare(`
          SELECT s.*, u.display_name as pustu_name 
          FROM shipments s 
          JOIN users u ON s.pustu_id = u.id 
          WHERE s.pustu_id = ? 
          ORDER BY s.created_at DESC
        `).all(Number(pustu_id));
      }

      console.log(`Found ${shipments.length} shipments. Fetching samples for each...`);

      const result = shipments.map((ship: any) => {
        const samples = db.prepare("SELECT * FROM samples WHERE shipment_id = ?").all(Number(ship.id));
        return {
          ...ship,
          id: Number(ship.id),
          pustu_id: Number(ship.pustu_id),
          patients: samples.map((samp: any) => ({
            ...samp,
            id: Number(samp.id),
            shipment_id: Number(samp.shipment_id),
            sample_types: JSON.parse(samp.sample_types)
          }))
        };
      });
      
      console.log("Successfully prepared shipment data with samples.");
      res.json(result);
    } catch (error) {
      console.error("CRITICAL ERROR in GET /api/shipments:", error);
      res.status(500).json({ error: "Gagal mengambil data pengiriman dari database" });
    }
  });

  app.put("/api/shipments/:id/verify", (req, res) => {
    const { id } = req.params;
    const { receiver_name, received_at, status, rejection_reason, checked_samples } = req.body;
    try {
      if (status === 'rejected') {
        db.prepare(`
          UPDATE shipments 
          SET status = 'rejected', receiver_name = ?, received_at = ?, rejection_reason = ? 
          WHERE id = ?
        `).run(receiver_name, received_at, rejection_reason, id);
        return res.json({ success: true });
      }

      // Handle 'received' with potential partial receipt
      const shipmentId = Number(id);
      const originalShipment = db.prepare("SELECT * FROM shipments WHERE id = ?").get(shipmentId) as any;
      const originalSamples = db.prepare("SELECT * FROM samples WHERE shipment_id = ?").all(shipmentId) as any[];

      const receivedSamples: any[] = [];
      const pendingSamples: any[] = [];

      originalSamples.forEach(sample => {
        const sampleId = Number(sample.id);
        const allTypes = JSON.parse(sample.sample_types) as string[];
        const checkedTypes = checked_samples[sampleId] || [];
        
        const receivedTypes = allTypes.filter(t => checkedTypes.includes(t));
        const unreceivedTypes = allTypes.filter(t => !checkedTypes.includes(t));

        if (receivedTypes.length > 0) {
          receivedSamples.push({ ...sample, sample_types: receivedTypes });
        }
        if (unreceivedTypes.length > 0) {
          pendingSamples.push({ ...sample, sample_types: unreceivedTypes });
        }
      });

      if (receivedSamples.length === 0) {
        return res.status(400).json({ error: "Pilih minimal satu sampel untuk diterima" });
      }

      if (pendingSamples.length === 0) {
        // Full receipt
        db.prepare(`
          UPDATE shipments 
          SET status = 'received', receiver_name = ?, received_at = ?, rejection_reason = NULL 
          WHERE id = ?
        `).run(receiver_name, received_at, shipmentId);
      } else {
        // Partial receipt - Split shipment
        const transaction = db.transaction(() => {
          // 1. Update current shipment to 'received'
          db.prepare(`
            UPDATE shipments 
            SET status = 'received', receiver_name = ?, received_at = ?, rejection_reason = NULL 
            WHERE id = ?
          `).run(receiver_name, received_at, shipmentId);

          // 2. Update current shipment's samples to only include received ones
          db.prepare("DELETE FROM samples WHERE shipment_id = ?").run(shipmentId);
          const insertSample = db.prepare("INSERT INTO samples (shipment_id, patient_name, lab_number, sample_types) VALUES (?, ?, ?, ?)");
          receivedSamples.forEach(s => {
            insertSample.run(shipmentId, s.patient_name, s.lab_number, JSON.stringify(s.sample_types));
          });

          // 3. Create a NEW shipment for pending samples
          const insertShipment = db.prepare("INSERT INTO shipments (pustu_id, shipment_date, photo_url, status) VALUES (?, ?, ?, 'pending')");
          const info = insertShipment.run(originalShipment.pustu_id, originalShipment.shipment_date, originalShipment.photo_url);
          const newShipmentId = info.lastInsertRowid;

          // 4. Insert pending samples into new shipment
          pendingSamples.forEach(s => {
            insertSample.run(newShipmentId, s.patient_name, s.lab_number, JSON.stringify(s.sample_types));
          });
        });
        transaction();
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Error verifying shipment:", error);
      res.status(500).json({ error: "Gagal memverifikasi pengiriman" });
    }
  });

  app.get("/api/pustus", (req, res) => {
    try {
      const pustus = db.prepare("SELECT id, display_name FROM users WHERE role = 'pustu'").all();
      res.json(pustus);
    } catch (error) {
      res.status(500).json({ error: "Gagal mengambil data pustu" });
    }
  });

  app.get("/api/reports", (req, res) => {
    const { pustu_id, start_date, end_date, sample_type, status } = req.query;
    
    try {
      let query = `
        SELECT 
          s.id as shipment_id,
          u.display_name as pustu_name,
          s.shipment_date,
          s.status,
          s.received_at,
          s.rejection_reason,
          samp.patient_name,
          samp.lab_number,
          samp.sample_types
        FROM shipments s
        JOIN users u ON s.pustu_id = u.id
        JOIN samples samp ON s.id = samp.shipment_id
        WHERE 1=1
      `;
      const params: any[] = [];

      if (pustu_id && pustu_id !== 'all') {
        query += " AND s.pustu_id = ?";
        params.push(Number(pustu_id));
      }
      if (start_date) {
        query += " AND s.shipment_date >= ?";
        params.push(start_date);
      }
      if (end_date) {
        query += " AND s.shipment_date <= ?";
        params.push(end_date);
      }
      if (status && status !== 'all') {
        query += " AND s.status = ?";
        params.push(status);
      }

      let rows = db.prepare(query).all(...params) as any[];

      // Filter by sample_type in memory because it's stored as JSON string
      if (sample_type && sample_type !== 'all') {
        rows = rows.filter(row => {
          const types = JSON.parse(row.sample_types);
          return types.includes(sample_type);
        });
      }

      const result = rows.map(row => ({
        ...row,
        sample_types: JSON.parse(row.sample_types)
      }));

      res.json(result);
    } catch (error) {
      console.error("Error generating report:", error);
      res.status(500).json({ error: "Gagal menghasilkan laporan" });
    }
  });

  // Vite middleware for development
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    console.log("Starting in DEVELOPMENT mode with Vite middleware...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Starting in PRODUCTION mode...");
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  const PORT = 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
