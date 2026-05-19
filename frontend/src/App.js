import React from 'react';
import PaymentForm from './components/PaymentForm';
import './App.css';

function App() {
  return (
    <div className="App">
      <header className="App-header">
        <h1>MetClawPolis</h1>
        <p>Secure Payment Processing</p>
      </header>
      <main>
        <PaymentForm />
      </main>
      <footer className="App-footer">
        <p>&copy; {new Date().getFullYear()} MetClawPolis. All rights reserved.</p>
      </footer>
    </div>
  );
}

export default App;
