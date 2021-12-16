import React, { lazy, Suspense } from "react";
// import TestPage from "./TestPage/TestPage.js";

const TestPage = lazy(()=> import('./TestPage/TestPage'))

function App() {
  return (
    <div className="App">
        <Suspense fallback={<div>Loading</div>} >
          <TestPage/>
        </Suspense>
    </div>
  );
}

export default App;
