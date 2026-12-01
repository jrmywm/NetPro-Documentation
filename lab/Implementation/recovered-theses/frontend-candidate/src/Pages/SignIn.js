import axios from "axios";
import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Toast } from "primereact/toast";
import { NetProLogo } from "./Dashboard";

export default function SignIn() {
  const navigateTo = useNavigate();
  const token = localStorage.getItem("token");
  const toast = useRef(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    if (token) {
      navigateTo("/dashboard");
    }
  }, [token, navigateTo]);

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!email || !password) {
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "Please fill in all fields",
        life: 3000,
      });
      return;
    }

    const body = { email, password };

    axios
      .post(`${process.env.REACT_APP_BASE_URL}/user/login`, body)
      .then((response) => {
        if (response.data.message === "Success") {
          localStorage.setItem("token", response.data.loginResult.token);
          toast.current.show({
            severity: "success",
            summary: "Success",
            detail: "Logged in successfully",
            life: 3000,
          });
          setTimeout(() => {
            navigateTo("/dashboard");
          }, 1100);
        }
      })
      .catch((error) => {
        toast.current.show({
          severity: "error",
          summary: "Error",
          detail: error.response?.data?.message || "Unable to sign in",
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
            Sign in to your account
          </h1>
          <p className="mt-1 text-center text-sm text-slate-500">
            Access packet broker telemetry and policy controls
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
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="block w-full rounded-lg border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-blue-600 focus:ring-blue-600"
                  placeholder="operator@netpro.local"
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
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="block w-full rounded-lg border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-blue-600 focus:ring-blue-600"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex w-full justify-center rounded-lg bg-orange-500 hover:bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              Sign in
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            Not a member?{" "}
            <Link
              to="/register"
              className="font-semibold text-blue-600 hover:text-blue-700"
            >
              Register here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
