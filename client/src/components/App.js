import React, { lazy, Suspense } from "react";
import SocketProvider from "../SocketProvider";
// import TestPage from "./TestPage/TestPage.js";

const TestPage = lazy(()=> import('./TestPage/TestPage'))

function App() {
  return (
    <div className="App">
          <SocketProvider>
        <Suspense fallback={<div>Loading</div>} >
          <TestPage/>
        </Suspense>
          </SocketProvider>
    </div>
  );
}

export default App;
