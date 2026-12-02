const { Sequelize } = require("sequelize");

const { POSTGRES_HOST, POSTGRES_PORT, POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB } = process.env;
if (!POSTGRES_USER || !POSTGRES_PASSWORD || !POSTGRES_DB) {
    throw new Error("POSTGRES_USER, POSTGRES_PASSWORD, and POSTGRES_DB are required");
}

module.exports = new Sequelize({
    dialect: "postgres",
    host: POSTGRES_HOST || "localhost",
    port: POSTGRES_PORT || 5432,
    username: POSTGRES_USER,
    password: POSTGRES_PASSWORD,
    database: POSTGRES_DB,
    timezone: "+07:00",
    logging: false,
});
