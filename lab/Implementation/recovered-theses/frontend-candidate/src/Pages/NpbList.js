import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import NPBCard from "../components/NPBCard";
import AddNewDevice from "../components/AddNewDevice";
import ProgressSpinner from "../components/ProgressSpinner";
import { Dropdown } from "primereact/dropdown";

let cachedNpbCards = null;

const NpbList = () => {
  const navigateTo = useNavigate();
  const location = useLocation();
  const [npbCards, setNpbCards] = useState([]);
  const [isAddNewDeviceOpen, setIsAddNewDeviceOpen] = useState(false);
  const [sortNpb, setSortNpb] = useState(null);
  const [loading, setLoading] = useState(true);
  const token = localStorage.getItem("token");

  useEffect(() => {
    if (!token) navigateTo("/");
  }, [navigateTo, token]);

  const items = [
    { name: "Name", value: "name" },
    { name: "Status", value: "status" },
    { name: "Creation Date", value: "createdAt" },
  ];

  useEffect(() => {
    const state = location.state;
    if (state?.npbCards) {
      setNpbCards(state.npbCards);
      setLoading(false);
    } else {
      fetchData();
    }
  }, [location.state]);

  useEffect(() => {
    const intervalId = setInterval(updateData, 10000);
    return () => clearInterval(intervalId);
  }, []);

  useEffect(() => {
    updateData();
  }, [sortNpb]);

  const fetchData = () => {
    if (cachedNpbCards) {
      setNpbCards(cachedNpbCards);
      setLoading(false);
    } else {
      axios
        .get(`${process.env.REACT_APP_BASE_URL}/npb/npbs`, {
          params: { sortParam: sortNpb ? sortNpb : "name" },
        })
        .then((response) => {
          const data = response.data;
          setNpbCards(data);
          cachedNpbCards = data;
          setLoading(false);
        })
        .catch((error) => {
          console.error("Error fetching NPB data: ", error);
          setLoading(false);
        });
    }
  };

  const updateData = () => {
    axios
      .get(`${process.env.REACT_APP_BASE_URL}/npb/npbs`, {
        params: { sortParam: sortNpb ? sortNpb : "name" },
      })
      .then((response) => {
        const data = response.data;
        setNpbCards(data);
        cachedNpbCards = data;
      })
      .catch((error) => {
        console.error("Error fetching NPB data: ", error);
      });
  };

  const openPopup = () => setIsAddNewDeviceOpen(true);
  const closePopup = () => setIsAddNewDeviceOpen(false);

  const handleNpbCardClick = (id) => {
    navigateTo(`/dashboard/npb?id=${encodeURIComponent(id)}`, {
      state: { npbCards },
    });
  };

  const handleDeviceAdded = () => {
    updateData();
  };

  return (
    <div className="relative">
      {loading && (
        <div className="fixed inset-0 flex items-center justify-center bg-slate-900/10 backdrop-blur-[1px] z-30">
          <ProgressSpinner />
        </div>
      )}

      <header className="netpro-page-lead">
        <div>
          <div className="netpro-kicker">Infrastructure</div>
          <h1 className="netpro-title">Packet Brokers</h1>
          <p>Select a packet broker to inspect live traffic counters and download its config.</p>
        </div>
        <button type="button" onClick={openPopup} className="netpro-action">
          Add new device +
        </button>
      </header>

      <AddNewDevice
        isOpen={isAddNewDeviceOpen}
        onClose={closePopup}
        onDeviceAdded={handleDeviceAdded}
      />

      <section className="netpro-panel">
        <div className="netpro-panel-heading">
          <h2>All Packet Brokers ({npbCards.length})</h2>
          <Dropdown
            value={sortNpb}
            onChange={(e) => setSortNpb(e.value)}
            options={items}
            optionLabel="name"
            placeholder="Sort by"
            className="w-44 text-sm"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {npbCards.map((card) => (
            <div
              key={card.id}
              className="cursor-pointer"
              onClick={() => handleNpbCardClick(card.id)}
            >
              <NPBCard {...card} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default NpbList;
