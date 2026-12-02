const { Sequelize, DataTypes } = require("sequelize");
const db = require("../config/dpdkDatabase");

// Define the enum for website categories
const WebsiteCategories = Sequelize.ENUM(
  'Social Media',
  'News',
  'Education',
  'Entertainment',
  'Shopping',
  'Finance',
  'Health',
  'Sports',
  'Technology',
  'Other' // Add more categories as needed
);

const PsBlockedList = db.define(
  "ps_blocked_list",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    domain: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    ip_add: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    hit_count: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false,
    },
    category: { // New column for website category
      type: WebsiteCategories,
      allowNull: false,
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
    },
  },
  {
    tableName: "ps_blocked_list",
  }
);

db.sync();

module.exports = PsBlockedList;
