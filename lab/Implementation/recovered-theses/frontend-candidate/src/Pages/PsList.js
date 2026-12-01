import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import PolicyServerCard from "../components/PSCard";
import AddNewDevice from "../components/AddNewDevice";
import ProgressSpinner from "../components/ProgressSpinner";
import { Dropdown } from "primereact/dropdown";

let cachedPolicyServerCards = null;

const PsList = () => {
  const navigateTo = useNavigate();
  const location = useLocation();
  const [policyServerCards, setPolicyServerCards] = useState([]);
  const [isAddNewDeviceOpen, setIsAddNewDeviceOpen] = useState(false);
  const [sortPs, setSortPs] = useState(null);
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
    if (state?.policyServerCards) {
      setPolicyServerCards(state.policyServerCards);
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
  }, [sortPs]);

  const fetchData = () => {
    if (cachedPolicyServerCards) {
      setPolicyServerCards(cachedPolicyServerCards);
      setLoading(false);
    } else {
      axios
        .get(`${process.env.REACT_APP_BASE_URL}/ps/pss`, {
          params: { sortParam: sortPs ? sortPs : "name" },
        })
        .then((response) => {
          const data = response.data;
          setPolicyServerCards(data);
          cachedPolicyServerCards = data;
        })
        .catch((error) => {
          console.error("Error fetching Policy Server data: ", error);
        })
        .finally(() => {
          setLoading(false);
        });
    }
  };

  const updateData = () => {
    axios
      .get(`${process.env.REACT_APP_BASE_URL}/ps/pss`, {
        params: { sortParam: sortPs ? sortPs : "name" },
      })
      .then((response) => {
        const data = response.data;
        setPolicyServerCards(data);
        cachedPolicyServerCards = data;
      })
      .catch((error) => {
        console.error("Error fetching Policy Server data: ", error);
      });
  };

  const openPopup = () => setIsAddNewDeviceOpen(true);
  const closePopup = () => setIsAddNewDeviceOpen(false);

  const handlePolicyServerCardClick = (id) => {
    navigateTo(`/dashboard/ps?id=${encodeURIComponent(id)}`, {
      state: { policyServerCards },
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
          <h1 className="netpro-title">Policy Servers</h1>
          <p>Select a policy server to inspect DPI enforcement metrics and active rules.</p>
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
          <h2>All Policy Servers ({policyServerCards.length})</h2>
          <Dropdown
            value={sortPs}
            onChange={(e) => setSortPs(e.value)}
            options={items}
            optionLabel="name"
            placeholder="Sort by"
            className="w-44 text-sm"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {policyServerCards.map((card) => (
            <div
              key={card.id}
              className="cursor-pointer"
              onClick={() => handlePolicyServerCardClick(card.id)}
            >
              <PolicyServerCard {...card} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default PsList;
