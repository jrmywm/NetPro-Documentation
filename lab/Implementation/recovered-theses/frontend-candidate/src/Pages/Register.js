import { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { Toast } from "primereact/toast";
import { NetProLogo } from "./Dashboard";

export default function Register() {
  const navigateTo = useNavigate();

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const toast = useRef(null);

  const token = localStorage.getItem("token");
  useEffect(() => {
    if (token) {
      navigateTo("/dashboard");
    }
  }, [token, navigateTo]);

  const validateEmail = (value) => {
    const regex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    return regex.test(value);
  };

  const handleEmailChange = (e) => {
    const newEmail = e.target.value;
    setEmail(newEmail);
    if (newEmail && !validateEmail(newEmail)) {
      setEmailError("Invalid email format");
    } else {
      setEmailError("");
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!email || !password || !name) {
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "Please fill in all fields",
        life: 3000,
      });
      return;
    }

    const body = { email, password, name };

    axios
      .post(`${process.env.REACT_APP_BASE_URL}/user/register`, body)
      .then((response) => {
        if (response.data.message === "User added successfully") {
          toast.current.show({
            severity: "success",
            summary: "Success",
            detail: response.data.message,
            life: 2000,
          });
          setTimeout(() => {
            navigateTo("/");
          }, 1000);
        } else if (response.data.message === "email already in use") {
          toast.current.show({
            severity: "error",
            summary: "Error",
            detail: response.data.message,
            life: 3000,
          });
        }
      })
      .catch((error) => {
        toast.current.show({
          severity: "error",
          summary: "Error",
          detail: error.response?.data?.message || "Unable to register",
          life: 3000,
        });
        console.error(error);
      });
  };

  return (
    <div
      className="min-h-screen flex flex-col justify-center px-6 py-12"
      style={{ backgroundColor: "#f4f6fa" }}
    >
      <Toast ref={toast} />
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex flex-col items-center">
          <div
            className="rounded-2xl flex items-center justify-center shadow-sm"
            style={{
              width: "52px",
              height: "52px",
              backgroundColor: "#162238",
            }}
          >
            <NetProLogo className="netpro-mark" />
          </div>
          <span className="mt-3 text-xs font-bold uppercase tracking-widest text-orange-600">
            NetPro Operations
          </span>
          <h1 className="mt-1.5 text-center text-2xl font-bold tracking-tight text-slate-900">
            Register your account
          </h1>
          <p className="mt-1 text-center text-sm text-slate-500">
            Create an operator account for the NetPro dashboard
          </p>
        </div>

        <div className="mt-7 bg-white border border-slate-200 rounded-2xl shadow-sm p-7 sm:p-8">
          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-semibold text-slate-700"
              >
                Email address
              </label>
              <div className="mt-1.5">
                <input
                  id="email"
                  name="email"
                  type="text"
                  value={email}
                  onChange={handleEmailChange}
                  autoComplete="email"
                  required
                  className="block w-full rounded-lg border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-blue-600 focus:ring-blue-600"
                  placeholder="operator@netpro.local"
                />
                {emailError && (
                  <p className="mt-1 text-xs font-medium text-red-600">{emailError}</p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="name"
                className="block text-sm font-semibold text-slate-700"
              >
                Name
              </label>
              <div className="mt-1.5">
                <input
                  id="name"
                  name="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  required
                  className="block w-full rounded-lg border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-blue-600 focus:ring-blue-600"
                  placeholder="Alex Rivera"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-semibold text-slate-700"
              >
                Password
              </label>
              <div className="mt-1.5">
                <input
                  id="password"
                  name="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                  className="block w-full rounded-lg border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-blue-600 focus:ring-blue-600"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex w-full justify-center rounded-lg bg-orange-500 hover:bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              Register
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            Already have an account?{" "}
            <Link
              to="/"
              className="font-semibold text-blue-600 hover:text-blue-700"
            >
              Login here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
