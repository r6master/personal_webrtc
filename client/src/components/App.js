import React, { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
// import MainPage from "./MainPage/MainPage";

const MainPage = lazy(() => import("./MainPage/MainPage"));
const Spaces = lazy(() => import("./Spaces/Spaces"));

function App() {
  return (
    <BrowserRouter>
      <div className="App">
        <Suspense fallback={<div>Loading</div>}>
          <Routes>
            <Route exact path="/" element={<MainPage />} />
            <Route exact path="/spaces" element={<Spaces />} />
          </Routes>
        </Suspense>
      </div>
    </BrowserRouter>
  );
}

export default App;
