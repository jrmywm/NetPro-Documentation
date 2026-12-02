const express = require("express");
const router = express.Router();
const psController = require("../controllers/psController.js")

// Routes for ps
router.get("/pss", psController.getAllPSs);
router.post("/createps", psController.createPSs);
router.get("/psid/:id", psController.getPSById);
router.put("/update/:id", psController.updatePS);
router.delete("/delete/:id", psController.deletePS);

router.post("/ps-packet", psController.createPsPacket);
router.get('/ps-packet-total/:id', psController.getTotalPsPacketByPsId);
router.get(
  "/ps-packet-page/:id",
  psController.getPsPacketByPsIdWithPagination
);
router.get("/ps-packet/:id", psController.getPsPacketByPsId);
router.delete("/ps-packet/delete/:id", psController.deletePsPacket);

// Route for Hearbeat
router.post("/heartbeat", psController.createPsHeartbeat);
router.get('/heartbeat/:id', psController.getPsHeartbeatByPsId);

// Route for blocked list
router.post("/blocked-list", psController.createPsBlockedList);
router.get('/blocked-list', psController.getPsBlockedList);
router.put('/blocked-list/:id', psController.updatePsBlockedList);
router.delete('/blocked-list/:id', psController.deletePsBlockedList);
router.put('/blocked-list-count', psController.updateBlockedListHitCount);

module.exports = router;
