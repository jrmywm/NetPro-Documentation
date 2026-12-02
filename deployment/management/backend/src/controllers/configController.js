const configService = require("../services/configServices");

async function createConfig(req, res) {
  try {
    const {
      npbId,
      psId,
      hostname,
      txRingSize,
      numMbufs,
      mbufCacheSize,
      burstSize,
      maxTcpPayloadLen,
      statFile,
      statFileExt,
      timerPeriodStats,
      timerPeriodSend,
      maxPacketLen,
      rxRingSize,
    } = req.body;

    if (
      !npbId ||
      !psId ||
      !hostname ||
      !txRingSize ||
      !numMbufs ||
      !mbufCacheSize ||
      !burstSize ||
      !maxTcpPayloadLen ||
      !statFile ||
      !statFileExt ||
      !timerPeriodStats ||
      !timerPeriodSend ||
      !maxPacketLen ||
      !rxRingSize
    ) {
      return res.status(400).json({ error: "All fields are required" });
    }

    const configData = await configService.createConfig(
      npbId,
      psId,
      hostname,
      txRingSize,
      numMbufs,
      mbufCacheSize,
      burstSize,
      maxTcpPayloadLen,
      statFile,
      statFileExt,
      timerPeriodStats,
      timerPeriodSend,
      maxPacketLen,
      rxRingSize
    );
    res.json(configData);
  } catch (error) {
    console.error("Error creating config data:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
}

async function getConfigById(req, res) {
  const id = req.params.id; // Extract the ID from the route parameters

  try {
    // Check if ID is provided
    if (!id) {
      return res.status(400).json({ error: "ID must be provided" });
    }

    let configData = await configService.getConfigById(id, "npb");

    if (!configData) {
      configData = await configService.getConfigById(id, "ps");
    }

    if (!configData) {
      return res.status(404).json({ error: `Config Data not found` });
    }

    res.json(configData);
  } catch (error) {
    console.error("Error getting Config Data:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
}

async function updateConfig(req, res) {
  const id = req.params.id; // Extract the ID from the route parameters

  try {
    const {
      npbId,
      psId,
      hostname,
      txRingSize,
      numMbufs,
      mbufCacheSize,
      burstSize,
      maxTcpPayloadLen,
      statFile,
      statFileExt,
      timerPeriodStats,
      timerPeriodSend,
      maxPacketLen,
      rxRingSize,
    } = req.body;

    if (
      !npbId ||
      !psId ||
      !hostname ||
      !txRingSize ||
      !numMbufs ||
      !mbufCacheSize ||
      !burstSize ||
      !maxTcpPayloadLen ||
      !statFile ||
      !statFileExt ||
      !timerPeriodStats ||
      !timerPeriodSend ||
      !maxPacketLen ||
      !rxRingSize
    ) {
      return res.status(400).json({ error: "All fields are required" });
    }

    const data = {
      npbId: npbId,
      psId: psId,
      hostname: hostname,
      txRingSize: txRingSize,
      numMbufs: numMbufs,
      mbufCacheSize: mbufCacheSize,
      burstSize: burstSize,
      maxTcpPayloadLen: maxTcpPayloadLen,
      statFile: statFile,
      statFileExt: statFileExt,
      timerPeriodStats: timerPeriodStats,
      timerPeriodSend: timerPeriodSend,
      maxPacketLen: maxPacketLen,
      rxRingSize: rxRingSize,
    };

    const configData = await configService.updateConfig(id, data);
    if (!configData)
      return res.status(500).json({ error: true, message: "Update failed" });

    return res
      .status(200)
      .json({ error: false, message: "Configuration updated successfully" });
  } catch (error) {
    console.error("Error updating config data:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
}

async function deleteConfig(req, res) {
  const id = req.params.id; // Extract the ID from the route parameters

  try {
    // Check if ID is provided
    if (!id) {
      return res.status(400).json({ error: "ID must be provided" });
    }

    const configData = await configService.deleteConfig(id);
    console.log("configData", configData);
    console.log("id", id);

    if (!configData) {
      return res.status(404).json({ error: `Config Data not found` });
    }

    return res
      .status(200)
      .json({ error: false, message: "Configuration deleted successfully" });
  } catch (error) {
    console.error("Error deleting Config Data:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
}

module.exports = {
  createConfig,
  getConfigById,
  updateConfig,
  deleteConfig,
};
