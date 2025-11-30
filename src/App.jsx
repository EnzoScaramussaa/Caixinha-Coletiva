import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import HomePage from "./components/HomePage";
import CriarCaixinha from "./components/CriarCaixinha";
import AcessarCaixinha from "./components/AcessarCaixinha";
import CaixinhaPage from "./components/CaixinhaPage";
import ContractManager from "./components/ContractManager";

export default function App() {
  return (
    <Router>
      <div className="App">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/criar" element={<CriarCaixinha />} />
          <Route path="/acessar" element={<AcessarCaixinha />} />
          <Route path="/caixinha/:id" element={<CaixinhaPage />} />
          <Route path="/contratos" element={<ContractManager />} />
        </Routes>
      </div>
    </Router>
  );
}
