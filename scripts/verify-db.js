
require("dotenv").config();

const mysql = require("mysql2/promise");

async function verifyDatabase() {
  let connection;

  try {
    console.log("\n==================================");
    console.log("       TiDB CLOUD VERIFICATION");
    console.log("==================================\n");

    console.log("Connecting to the database...");

    connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT || 4000),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      ssl: {
        minVersion: "TLSv1.2",
        rejectUnauthorized: true
      }
    });

    console.log("Connection successful!\n");

    // Verify which database is connected
    const [databaseResult] = await connection.query(
      "SELECT DATABASE() AS database_name"
    );

    console.log("Connected database:", databaseResult[0].database_name);

    // Get all tables from the connected database
    const [tables] = await connection.query("SHOW TABLES");

    console.log("\n==================================");
    console.log("       DATABASE TABLES");
    console.log("==================================\n");

    if (tables.length === 0) {
      console.log("No tables found in this database.");
    } else {
      for (const table of tables) {
        const tableName = Object.values(table)[0];

        console.log(`\n✓ Table: ${tableName}`);

        // Display columns in each table
        const [columns] = await connection.query(
          `SHOW COLUMNS FROM \`${tableName.replace(/`/g, "``")}\``
        );

        columns.forEach((column) => {
          console.log(`   - ${column.Field} (${column.Type})`);
        });
      }
    }

    console.log("\n==================================");
    console.log("       VERIFICATION COMPLETE");
    console.log("==================================");

    console.log("\nYour cloud database is accessible.");
    console.log("The information above represents its current schema.\n");

  } catch (error) {
    console.error("\nDATABASE VERIFICATION FAILED!");
    console.error("Error:", error.message);

    process.exitCode = 1;

  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

verifyDatabase();
