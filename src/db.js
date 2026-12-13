import { openDB } from "idb";

const dbPromise = openDB("must-gps-collector", 1, {
  upgrade(db) {
    if (!db.objectStoreNames.contains("records")) {
      db.createObjectStore("records", { keyPath: "id" });
    }
  }
});

export async function getRecords() {
  return (await dbPromise).getAll("records");
}

export async function saveRecord(record) {
  return (await dbPromise).put("records", record);
}

export async function deleteRecord(id) {
  return (await dbPromise).delete("records", id);
}

export async function replaceRecords(records) {
  const db = await dbPromise;
  const tx = db.transaction("records", "readwrite");
  await tx.store.clear();
  for (const record of records) await tx.store.put(record);
  await tx.done;
}