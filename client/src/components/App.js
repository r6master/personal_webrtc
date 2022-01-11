import React, { lazy, Suspense } from "react";
// import SocketProvider from "../SocketProvider";


const MainPage = lazy(()=> import('./MainPage/MainPage'))

function App() {
  return (
    <div className="App">
        <Suspense fallback={<div>Loading</div>} >
          <MainPage/>
        </Suspense>

    </div>
  );
}

export default App;
