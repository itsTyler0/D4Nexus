import { migrate } from "drizzle-orm/postgres-js/migrator";
import { closeDb, getDb } from "@/db";

migrate(getDb(), { migrationsFolder: "drizzle" }).then(() => console.log("Migrations applied")).finally(closeDb);
