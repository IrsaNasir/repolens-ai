import { MongoClient, Db } from "mongodb";

const globalForMongo = globalThis as typeof globalThis & { mongoPromise?: Promise<MongoClient> };

// Connect only when first used, so `npm run build` does not need a database.
export async function getDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is missing. Copy .env.example to .env.local.");
  if (!globalForMongo.mongoPromise) {
    globalForMongo.mongoPromise = new MongoClient(uri, { serverSelectionTimeoutMS: 6000 })
      .connect()
      .catch((e) => {
        globalForMongo.mongoPromise = undefined;
        throw new Error(`MongoDB is not reachable. Is the MongoDB service running? (${e.message})`);
      });
  }
  return (await globalForMongo.mongoPromise).db(process.env.MONGODB_DB || "repolens_ai");
}
