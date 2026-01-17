import { useEffect, useState } from "react";
import { Route, Routes, Navigate, useNavigate } from "react-router-dom";
import { getSocket, subscribeSocketLoading, subscribeAuth } from "./services/wsClient";
import SocketLoading from "./components/SocketLoading";

import Signup from "./pages/Signup";
import ChatApp from "./pages/ChatApp";
import Login from "./pages/Login";
import { Toaster } from "react-hot-toast";
import "react-toastify/dist/ReactToastify.css";

function App() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // Mở socket ngay khi app load
  useEffect(() => {
    subscribeSocketLoading(setLoading);
    getSocket();
  }, []);

  useEffect(() => {
  return subscribeAuth(() => {
    navigate("/login", { replace: true });
  });
}, []);

  // Kiểm tra theme khi app load
  useEffect(() => {
    const saved = localStorage.getItem("theme");
    if (saved === "dark") {
      document.body.classList.add("dark");
    }
  }, []);

  return (
    <div>
      {loading && <SocketLoading />}
      <Routes>
        // Trang login
        <Route path="/" element={<Navigate to="/login" replace />} />
        {/* Signup */}
        <Route path="/signup" element={<Signup />} />
        {/* Login */}
        <Route path="/login" element={<Login />} />
        {/* Chat */}
        <Route path="/chat" element={<ChatApp />} />
      </Routes>


       <Toaster position="top-right" />
    </div>
  );
}

export default App;
