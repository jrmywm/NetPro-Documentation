import React, { useEffect, useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import axios from "axios";
import NPBCard from "../components/NPBCard";
import PolicyServerCard from "../components/PSCard";
import AddNewDevice from "../components/AddNewDevice";
import ProgressSpinner from "../components/ProgressSpinner";
import { Dropdown } from "primereact/dropdown";

let cachedNpbCards = null;
let cachedPolicyServerCards = null;

const Home = () => {
  const navigateTo = useNavigate();
  const location = useLocation();
  const [npbCards, setNpbCards] = useState([]);
  const [policyServerCards, setPolicyServerCards] = useState([]);
  const [isAddNewDeviceOpen, setIsAddNewDeviceOpen] = useState(false);
  const [sortNpb, setSortNpb] = useState(null);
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
    if (state) {
      setNpbCards(state.npbCards || []);
      setPolicyServerCards(state.policyServerCards || []);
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
  }, [sortNpb, sortPs]);

  const fetchData = () => {
    if (cachedNpbCards && cachedPolicyServerCards) {
      setNpbCards(cachedNpbCards);
      setPolicyServerCards(cachedPolicyServerCards);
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
        })
        .catch((error) => {
          console.error("Error fetching NPB data: ", error);
        });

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

    axios
      .get(`${process.env.REACT_APP_BASE_URL}/ps/pss`, {
        params: { sortParam: sortPs ? sortPs : "name" },
      })
      .then((response) => {
        const data = response.data;
        setPolicyServerCards(data);
      })
      .catch((error) => {
        console.error("Error fetching Policy Server data: ", error);
      });
  };

  const openPopup = () => setIsAddNewDeviceOpen(true);
  const closePopup = () => setIsAddNewDeviceOpen(false);

  const handleNpbCardClick = (id) => {
    navigateTo(`/dashboard/npb?id=${encodeURIComponent(id)}`, {
      state: { npbCards, policyServerCards },
    });
  };

  const handlePolicyServerCardClick = (id) => {
    navigateTo(`/dashboard/ps?id=${encodeURIComponent(id)}`, {
      state: { npbCards, policyServerCards },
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

      <div className="netpro-page-lead">
        <div>
          <div className="netpro-kicker">Infrastructure</div>
          <h1 className="netpro-title">Devices</h1>
          <p>Manage packet brokers and policy servers across your lab.</p>
        </div>
        <button type="button" onClick={openPopup} className="netpro-action">
          Add new device +
        </button>
      </div>

      <div className="netpro-summary">
        <article>
          <div className="netpro-summary-label">Packet brokers</div>
          <strong>{npbCards?.length ?? "—"}</strong>
          <span>Active DPDK traffic forwarders</span>
        </article>
        <article>
          <div className="netpro-summary-label">Policy servers</div>
          <strong>{policyServerCards?.length ?? "—"}</strong>
          <span>DPI enforcement nodes</span>
        </article>
      </div>

      <AddNewDevice
        isOpen={isAddNewDeviceOpen}
        onClose={closePopup}
        onDeviceAdded={handleDeviceAdded}
      />

      <section className="netpro-panel mb-5">
        <div className="netpro-panel-heading">
          <div className="flex items-center gap-3">
            <h2>Packet Broker</h2>
            <Link to="/dashboard/npbView">View all →</Link>
          </div>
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
          {npbCards.slice(0, 8).map((card) => (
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

      <section className="netpro-panel">
        <div className="netpro-panel-heading">
          <div className="flex items-center gap-3">
            <h2>Policy Server</h2>
            <Link to="/dashboard/psView">View all →</Link>
          </div>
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
          {policyServerCards.slice(0, 8).map((card) => (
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

export default Home;
