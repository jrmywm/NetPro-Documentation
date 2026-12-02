const express = require("express");
const router = express.Router();
const configController = require("../controllers/configController");

// Route for creating config
router.post("/create", configController.createConfig);
router.get("/:id", configController.getConfigById);
router.put("/update/:id", configController.updateConfig);
router.delete("/delete/:id", configController.deleteConfig);

module.exports = router;

