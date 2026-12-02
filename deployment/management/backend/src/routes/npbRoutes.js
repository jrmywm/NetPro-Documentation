const express = require("express");
const router = express.Router();
const npbController = require("../controllers/npbController");
const { route } = require("./psRoutes");

//NPB
router.get("/npbs", npbController.getAllNpbs);
router.post("/createnpb", npbController.createNpb);
router.get("/npbid/:id", npbController.getNpbById);
router.put("/update/:id", npbController.updateNpb);
router.delete("/delete/:id", npbController.deleteNpb);

// Route to create an NpbPacket
router.post("/npb-packet", npbController.createNpbPacket);
router.get('/npb-packet-total/:id', npbController.geTotalNpbPacketByNpbId);
router.get(
  "/npb-packet-page/:id",
  npbController.getNpbPacketByNpbIdWithPagination
);
router.get("/npb-packet/:id", npbController.getNpbPacketByNpbId);
router.delete("/npb-packet/delete/:id", npbController.deleteNpbPacket);

// Route for Hearbeat
router.post("/heartbeat", npbController.createNpbHeartbeat);
router.get('/heartbeat/:id', npbController.getNpbHeartbeatByNpbId);


module.exports = router;
