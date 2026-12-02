const psService = require("../services/psServices");
const psUtils = require("../utils/psUtils");
const { producer } = require("../config/kafkaConfig");

async function getAllPSs(req, res) {
  try {
    const pss = await psService.getAllModifiedPSs();
    const sortParam = req.query.sortParam || "name"; // Default sort parameter is 'name'

    if (!["name", "createdAt", "status"].includes(sortParam)) {
      return res.status(400).json({ error: "Invalid sort parameter" });
    }

    res.json(
      pss.sort((a, b) => {
        if (typeof a[sortParam] === "string") {
          return a[sortParam].localeCompare(b[sortParam]);
        } else if (
          typeof a[sortParam] === "number" ||
          a[sortParam] instanceof Date
        ) {
          return a[sortParam] - b[sortParam];
        } else {
          return 0;
        }
      })
    );
  } catch (error) {
    console.error("Error getting pss:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
}

async function getPSById(req, res) {
  const psId = req.params.id;

  try {
    const psInstance = await psService.getPSById(psId);

    if (!psInstance) {
      return res
        .status(404)
        .json({ error: `PS instance with ID ${psId} not found` });
    }

    res.json(psInstance);
  } catch (error) {
    console.error("Error getting PS instance by ID:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
}

async function createPSs(req, res) {
  try {
    const { name, location } = req.body;

    if (!name || !location) {
      return res.status(400).json({ error: "Name, location are required" });
    }

    const psInstance = await psService.createPS(name, location);
    res.json(psInstance);
  } catch (error) {
    console.error("Error creating PS instance:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
}

async function updatePS(req, res) {
  const psId = req.params.id;
  const { name, location } = req.body;

  try {
    const psInstance = await psService.getPSById(psId);

    if (!psInstance) {
      return res
        .status(404)
        .json({ error: `PS instance with ID ${psId} not found` });
    }

    const updatedPS = await psService.updatePS(psId, name, location);
    res.json(updatedPS);
  } catch (error) {
    console.error("Error updating PS instance:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
}

async function deletePS(req, res) {
  const psId = req.params.id;

  try {
    const psInstance = await psService.getPSById(psId);

    if (!psInstance) {
      return res
        .status(404)
        .json({ error: true, message: `PS instance with ID ${psId} not found` });
    }

    await psService.deletePS(psId);
    res.json({ error: false, message: `PS instance with ID ${psId} deleted successfully` });
  } catch (error) {
    console.error("Error deleting PS instance:", error);
    res.status(500).json({ error: true, message: "Internal Server Error" });
  }
}

async function createPsPacket(req, res) {
  try {
    const packets = req.body; // An array of JSON objects

    // Validate that packets is an array
    if (!Array.isArray(packets)) {
      return res
        .status(400)
        .json({ error: "Packets must be provided as an array" });
    }

    // Create an array to store the results
    const results = [];

    for (const packet of packets) {
      const {
        ps_id,
        rstClient,
        rstServer,
        rx_i_http_count,
        tx_i_http_count,
        rx_i_http_size,
        tx_i_http_size,
        rx_i_http_drop,
        rx_i_http_error,
        tx_i_http_error,
        rx_i_http_mbuf,
        rx_i_tls_count,
        tx_i_tls_count,
        rx_i_tls_size,
        tx_i_tls_size,
        rx_i_tls_drop,
        rx_i_tls_error,
        tx_i_tls_error,
        rx_i_tls_mbuf,
        rx_o_count,
        tx_o_count,
        rx_o_size,
        tx_o_size,
        rx_o_drop,
        rx_o_error,
        tx_o_error,
        rx_o_mbuf,
        time,
        rx_i_http_throughput,
        rx_i_tls_throughput,
        tx_o_throughput,
      } = packet;

      // Check if the ps with the provided ps_id exists
      const existingPs = await psService.getPSById(ps_id);
      if (!existingPs) {
        return res.status(404).json({ error: `Ps with id ${ps_id} not found` });
      }

      const psPacket = await psService.createPsPacket({
        ps_id,
        rstClient,
        rstServer,
        rx_i_http_count,
        tx_i_http_count,
        rx_i_http_size,
        tx_i_http_size,
        rx_i_http_drop,
        rx_i_http_error,
        tx_i_http_error,
        rx_i_http_mbuf,
        rx_i_tls_count,
        tx_i_tls_count,
        rx_i_tls_size,
        tx_i_tls_size,
        rx_i_tls_drop,
        rx_i_tls_error,
        tx_i_tls_error,
        rx_i_tls_mbuf,
        rx_o_count,
        tx_o_count,
        rx_o_size,
        tx_o_size,
        rx_o_drop,
        rx_o_error,
        tx_o_error,
        rx_o_mbuf,
        time,
        rx_i_http_throughput,
        rx_i_tls_throughput,
        tx_o_throughput,
      });

      results.push(psPacket);
    }

    //send success message
    res.status(200).json({ message: "Success" });
  } catch (error) {
    console.error("Error creating PsPackets:", error);
    res.status(500).json({ error: error.message });
  }
}

async function getTotalPsPacketByPsId(req, res) {
  const psId = req.params.id;

  // Check if psId is null or undefined
  if (!psId) {
    return res.status(400).json({ error: "Ps ID is required." });
  }

  try {
    const psPackets = await psService.getTotalPsPacketById(psId);

    if (psPackets.length === 0) {
      return res.json({
        message: `No Ps Packets found for Ps with id ${psId}`,
      });
    }

    res.json(psPackets);
  } catch (error) {
    console.error("Error getting ps_packet:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
}

async function getPsPacketByPsId(req, res) {
  const psId = req.params.id;

  // Check if psId is null or undefined
  if (!psId) {
    return res.status(400).json({ error: "Ps ID is required." });
  }

  try {
    const psPackets = await psService.getPsPacketById(psId);

    if (psPackets.length === 0) {
      return res.json({
        message: `No Ps Packets found for Ps with id ${psId}`,
      });
    }

    res.json(psPackets);
  } catch (error) {
    console.error("Error getting ps_packet:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
}

// Updated controller function to handle pagination with parameters in the request body
async function getPsPacketByPsIdWithPagination(req, res) {
  const psId = req.params.id;
  const page = parseInt(req.query.page);
  const pageSize = parseInt(req.query.pageSize);

  // Check if psId is null or undefined
  if (!psId) {
    return res.status(400).json({ error: "Ps ID is required." });
  }

  try {
    const { count, rows: psPackets } =
      await psService.getPsPacketByIdWithPagination(psId, page, pageSize); // Pass pagination parameters to service

    if (psPackets.length === 0) {
      return res.json({
        message: `No Ps Packets found for Ps with id ${psId}`,
      });
    }

    res.json({ count, psPackets }); // Send response with packets and total count
  } catch (error) {
    console.error("Error getting ps_packet:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
}

async function deletePsPacket(req, res) {
  const psId = req.params.id;

  try {
    const psPacket = await psService.getPSById(psId);

    if (!psPacket) {
      return res
        .status(404)
        .json({ error: true, message: `PS Packet with ID ${psId} not found` });
    }

    const deletedCount = await psService.deletePsPacket(psId);

    if (!deletedCount) {
      return res
        .status(404)
        .json({ error: true, message: `No PS Packets found with ID ${psId} to delete` });
    }

    res.json({
      error: false,
      message: `${deletedCount} PsPacket(s) deleted successfully`,
    });
  } catch (error) {
    console.error("Error deleting PS Packet:", error);
    res.status(500).json({ error: true, message: "Internal Server Error" });
  }
}

async function createPsHeartbeat(req, res) {
  try {
    const heartbeats = req.body;

    // Validate that heartbeats is an array
    if (!Array.isArray(heartbeats)) {
      return res
        .status(400)
        .json({ error: "Heartbeats must be provided as an array" });
    }

    // Create an array to store the results
    const results = [];

    // Iterate over each heartbeat object in the array
    for (const heartbeat of heartbeats) {
      const { ps_id, time } = heartbeat;

      // Check if the Ps with the provided Ps_id exists
      const existingPs = await psService.getPSById(ps_id);
      if (!existingPs) {
        return res.status(404).json({ error: `Ps with id ${ps_id} not found` });
      }

      // Create a new heartbeat record
      const newHeartbeat = await psService.createHeartbeat(ps_id, time);
      results.push(newHeartbeat);
    }

    // Send success response with created heartbeat records
    res.status(200).json({
      message: "Heartbeats created successfully",
      heartbeats: results,
    });
  } catch (error) {
    console.error("Error creating Ps heartbeat:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
}

async function getPsHeartbeatByPsId(req, res) {
  const psId = req.params.id;

  // Check if psId is null or undefined
  if (!psId) {
    return res.status(400).json({ error: "Ps ID is required." });
  }

  try {
    const psHeartbeat = await psService.getAllHeartbeatbyPsId(psId);

    if (psHeartbeat.length === 0) {
      return res.json({
        message: `No ps Heartbeat found for ps with id ${psId}`,
      });
    }

    res.json(psHeartbeat);
  } catch (error) {
    console.error("Error getting ps_heartbeat:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
}

async function performHeartbeatCheck() {
  try {
    console.log("Running heartbeat check...");
    // Fetch all modified ps objects
    let modifiedPss = await psService.getAllModifiedPSs();

    // Sort modified ps objects by ID to ensure consistent processing order
    modifiedPss.sort((a, b) => a.id - b.id);

    // Create an array of promises for updating ps statuses
    const updatePromises = modifiedPss.map(async (ps) => {
      const ps_id = ps.id;
      const isHeartbeatAlive = await psService.getPsHeartbeatByPsId(ps_id);
      console.log(`Heartbeat for ps_id ${ps_id} is alive:`, isHeartbeatAlive);

      // Update ps status based on heartbeat check result
      if (isHeartbeatAlive) {
        // Heartbeat is alive, set status to Active
        await psService.updatePsStatus(ps_id, "Active");
        console.log(`Status updated for ps_id ${ps_id} to Active`);
      } else {
        // Heartbeat is not alive, set status to Inactive
        await psService.updatePsStatus(ps_id, "Inactive");
        console.log(`Status updated for ps_id ${ps_id} to Inactive`);
      }
    });

    // Wait for all update promises to complete
    await Promise.all(updatePromises);

    console.log("All ps statuses updated successfully.");
  } catch (error) {
    console.error("Error in heartbeat check:", error);
  }
}

// Controller function to create a PS blocked list
async function createPsBlockedList(req, res) {
  try {
    const { name, domain, ip_add, category } = req.body;
    // Check if the Ps with the provided Ps_id exists

    // Call the service function to create the PS blocked list
    const createdBlockedList = await psService.createPsBlockedList(
      name,
      domain,
      ip_add,
      category
    );

    // Check if the blocked list was successfully created
    if (createdBlockedList) {
      // Send message only if the blocked list was created successfully
      producer.send({
        topic: "dpdk-blocked-list",
        messages: [
          {
            key: "List",
            value: JSON.stringify({ createdBlockedList, type: "create" }),
          },
        ],
      });
    }

    res.status(200).json({ message: "Success", createdBlockedList });
  } catch (error) {
    res.status(500).json({ error: error.message });
    console.error("Error creating PS blocked list:", error);
    throw new Error("Failed to create PS blocked list");
  }
}

async function getPsBlockedList(req, res) {
  try {
    const psBlockedList = await psService.getAllPsBlockedList();

    if (psBlockedList.length === 0) {
      return res.json({
        message: `No PS blocked list found`,
      });
    }

    res.json(psBlockedList.sort((a, b) => b.createdAt - a.createdAt));
  } catch (error) {
    res.status(500).json({ error: "Internal Server Error" });
  }
}

async function deletePsBlockedList(req, res) {
  try {
    const id = req.params.id;
    const deletedBlockedList = await psService.deletePsBlockedList(id);

    if (!deletedBlockedList) {
      return res
        .status(404)
        .json({ error: `Blocked list with id ${id} not found` });
    }

    // Send message only if the blocked list was deleted successfully
    producer.send({
      topic: "dpdk-blocked-list",
      messages: [
        {
          key: "List",
          value: JSON.stringify({ deletedBlockedList, type: "delete" }),
        },
      ],
    });

    res.status(200).json({
      message: "Blocked list successfully deleted",
      deletedBlockedList,
    });
  } catch (error) {
    console.error("Error deleting blocked list:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
}

async function updatePsBlockedList(req, res) {
  try {
    const id = req.params.id;
    const { name, domain, ip_add, category } = req.body;
    const updatedBlockedList = await psService.updatePsBlockedList(
      id,
      name,
      domain,
      ip_add,
      category
    );
    if (!updatedBlockedList) {
      return res
        .status(404)
        .json({ error: `Blocked list with id ${id} not found` });
    }
    producer.send({
      topic: "dpdk-blocked-list",
      messages: [
        {
          key: "List",
          value: JSON.stringify({ updatedBlockedList, type: "update" }),
        },
      ],
    });
    res.status(200).json({
      message: "Blocked list successfully updated",
      updatedBlockedList,
    });
  } catch (error) {
    console.error("Error updating blocked list:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
}

async function updateBlockedListHitCount(req, res) {
  try {
    const blockedLists = req.body;
    const updatedBlockedListResults = [];

    // Fetch all blocked lists from the service
    const allBlockedLists = await psService.getAllPsBlockedList();

    for (let blockedList of blockedLists) {
      const { id, hit_count } = blockedList;

      // Skip if id is empty
      if (!id) {
        updatedBlockedListResults.push({
          id,
          error: "id is empty",
        });
        continue;
      }

      // Check if the id exists in the list of all blocked lists
      const idExists = allBlockedLists.some((list) => list.id === id);

      if (!idExists) {
        updatedBlockedListResults.push({
          id,
          error: `Blocked list with id ${id} not found`,
        });
        continue;
      }

      const updatedBlockedList = await psService.updateBlockedListHitCount(
        id,
        hit_count
      );

      updatedBlockedListResults.push({
        id,
        message: "Blocked list hit count successfully updated",
      });
    }

    res.status(200).json(updatedBlockedListResults);
  } catch (error) {
    console.error("Error updating blocked list hit counts:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
}

module.exports = {
  getAllPSs,
  getPSById,
  createPSs,
  updatePS,
  deletePS,
  createPsPacket,
  getTotalPsPacketByPsId,
  getPsPacketByPsId,
  getPsPacketByPsIdWithPagination,
  deletePsPacket,
  createPsHeartbeat,
  getPsHeartbeatByPsId,
  performHeartbeatCheck,
  createPsBlockedList,
  getPsBlockedList,
  updatePsBlockedList,
  updateBlockedListHitCount,
  deletePsBlockedList,
};
