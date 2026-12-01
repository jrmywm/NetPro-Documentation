import React, { useState, useRef, useEffect } from "react";
import axios from "axios";
import generateConfigFileContent from "./GenerateConfigFileContent";
import { Toast } from "primereact/toast";

const AddNewDevice = ({ isOpen, onClose, onDeviceAdded }) => {
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [periodStats, setPeriodStats] = useState("");
  const [periodSend, setPeriodSend] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const toast = useRef(null);

  const handleNextPage = () => setCurrentPage(2);
  const handlePrevPage = () => setCurrentPage(1);

  useEffect(() => {
    if (isOpen) {
      setName("");
      setLocation("");
      setPeriodStats("");
      setPeriodSend("");
      setCurrentPage(1);
    }
  }, [isOpen]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      if (currentPage === 1) {
        handleNextPage();
        return;
      }

      const npbResponse = await axios.post(
        `${process.env.REACT_APP_BASE_URL}/npb/createnpb`,
        { name, location }
      );
      const npbId = npbResponse.data.id;

      const psResponse = await axios.post(
        `${process.env.REACT_APP_BASE_URL}/ps/createps`,
        { name, location }
      );
      const psId = psResponse.data.id;

      const configFileContent = generateConfigFileContent(
        npbId,
        psId,
        process.env.REACT_APP_BASE_URL,
        periodStats,
        periodSend
      );

      const blob = new Blob([configFileContent], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "config.cfg");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      const staticConfigValues = {
        maxPacketLen: 1500,
        rxRingSize: 1024,
        txRingSize: 1024,
        numMbufs: 8191,
        mbufCacheSize: 250,
        burstSize: 32,
        maxTcpPayloadLen: 1024,
        statFile: "stats/stats",
        statFileExt: ".csv",
      };

      const configData = {
        npbId,
        psId,
        hostname: process.env.REACT_APP_BASE_URL,
        ...staticConfigValues,
        timerPeriodStats: periodStats,
        timerPeriodSend: periodSend,
      };

      await axios.post(
        `${process.env.REACT_APP_BASE_URL}/config/create`,
        configData
      );

      onDeviceAdded();
      onClose();

      toast.current.show({
        severity: "success",
        summary: "Success",
        detail: "Device added successfully.",
      });
    } catch (error) {
      console.error("Error adding new device: ", error);
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "Error adding new device.",
      });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 flex justify-center items-center bg-slate-900/50 backdrop-blur-sm z-50 p-4">
      <Toast ref={toast} />
      <div className="bg-white border border-slate-200 shadow-xl p-6 sm:p-7 rounded-2xl w-full max-w-lg">
        {currentPage === 1 && (
          <>
            <div className="netpro-kicker">Provisioning</div>
            <h2 className="text-xl font-bold text-slate-900 mb-4">Add New Device</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="name" className="block text-sm font-semibold text-slate-700 mb-1">
                  Name
                </label>
                <input
                  type="text"
                  id="name"
                  className="border border-slate-300 px-3 py-2 w-full rounded-lg text-sm focus:border-blue-600 focus:ring-blue-600"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. University Campus"
                  maxLength={30}
                />
              </div>
              <div>
                <label htmlFor="location" className="block text-sm font-semibold text-slate-700 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  id="location"
                  className="border border-slate-300 px-3 py-2 w-full rounded-lg text-sm focus:border-blue-600 focus:ring-blue-600"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Building A, Floor 1, Room 101"
                  maxLength={60}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="periodStats" className="block text-sm font-semibold text-slate-700 mb-1">
                    Period Stats (1–60s)
                  </label>
                  <input
                    type="number"
                    id="periodStats"
                    className="border border-slate-300 px-3 py-2 w-full rounded-lg text-sm focus:border-blue-600 focus:ring-blue-600"
                    value={periodStats}
                    onChange={(e) => {
                      const value = e.target.value === "" ? "" : Math.min(Math.max(e.target.value, 1), 60);
                      setPeriodStats(value);
                    }}
                    placeholder="e.g. 2 seconds"
                    min="1"
                    max="60"
                  />
                </div>
                <div>
                  <label htmlFor="periodSend" className="block text-sm font-semibold text-slate-700 mb-1">
                    Period Send (1–60m)
                  </label>
                  <input
                    type="number"
                    id="periodSend"
                    className="border border-slate-300 px-3 py-2 w-full rounded-lg text-sm focus:border-blue-600 focus:ring-blue-600"
                    value={periodSend}
                    onChange={(e) => {
                      const value = e.target.value === "" ? "" : Math.min(Math.max(e.target.value, 1), 60);
                      setPeriodSend(value);
                    }}
                    placeholder="e.g. 2 minutes"
                    min="1"
                    max="60"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  onClick={onClose}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="netpro-action"
                  onClick={handleNextPage}
                >
                  Next
                </button>
              </div>
            </form>
          </>
        )}
        {currentPage === 2 && (
          <>
            <div className="netpro-kicker">Confirmation</div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">Confirm and Download</h2>
            <p className="text-sm text-slate-600 mb-5">
              Create the paired Packet Broker and Policy Server records for <strong>{name || "this device"}</strong> and download <code className="font-mono text-xs">config.cfg</code>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                onClick={handlePrevPage}
              >
                Back
              </button>
              <button
                type="submit"
                className="netpro-action"
                onClick={handleSubmit}
              >
                Confirm &amp; Download
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default AddNewDevice;
