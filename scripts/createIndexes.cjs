const { MongoClient, ServerApiVersion } = require("mongodb");

async function createIndexes() {
  const uri = process.env.URI;
  const dbName = process.env.DB_NAME;

  if (!uri) throw new Error("Missing environment variable URI");
  if (!dbName) throw new Error("Missing environment variable DB_NAME");

  const client = new MongoClient(uri, {
    serverApi: {
      version: ServerApiVersion.v1,
      strict: true,
      deprecationErrors: true,
    },
  });

  try {
    await client.connect();
    const db = client.db(dbName);

    await Promise.all([
      db.collection("users").createIndex(
        { email: 1 },
        { name: "users_email_unique", unique: true },
      ),
      db.collection("projectMembers").createIndex(
        { projectId: 1, userId: 1 },
        { name: "project_members_project_user_unique", unique: true },
      ),
      db.collection("tasks").createIndex(
        { projectId: 1, status: 1, order: 1 },
        { name: "tasks_project_status_order" },
      ),
      db.collection("comments").createIndex(
        { taskId: 1, createdAt: 1 },
        { name: "comments_task_created" },
      ),
      db.collection("notifications").createIndex(
        { recipientId: 1, createdAt: -1 },
        { name: "notifications_recipient_created" },
      ),
    ]);

    console.log("Database indexes created successfully.");
  } finally {
    await client.close();
  }
}

createIndexes().catch((error) => {
  console.error("Failed to create database indexes:", error);
  process.exitCode = 1;
});
