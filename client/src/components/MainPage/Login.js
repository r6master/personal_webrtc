import React from 'react';

function Login(props) {
  const {handleLoginCheck, isLoggedIn} = props;

  const [username, setUsername] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [errMessage, setErrMessage] = React.useState('');

  const handleSubmit = () => {
    if (
      process.env.REACT_APP_USERNAME === username &&
      process.env.REACT_APP_PASSWORD === password
    ) {
      console.log('user logged in successfully');
      handleLoginCheck();
    } else {
      setErrMessage('Your username or password is incorrect');
    }
  };

  const handleEnter = (e) => {
    if (e.key === 'Enter') {
      if (
        process.env.REACT_APP_USERNAME === username &&
        process.env.REACT_APP_PASSWORD === password
      ) {
        console.log('user logged in successfully');
        handleLoginCheck();
      } else {
        setErrMessage('Your username or password is incorrect');
      }
    }
  };

  return (
    <div
      className={isLoggedIn ? 'LoginBox HideElement' : 'LoginBox'}
      onKeyPress={handleEnter}
    >
      <div className="InputBox">
        <h2>Login</h2>
        <span className="ErrorMessage">{errMessage ? errMessage : null}</span>
        <label htmlFor="username-input">USERNAME</label>
        <input
          type="text"
          id="username-input"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <label htmlFor="password-input">PASSWORD</label>
        <input
          type="password"
          id="password-input"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button onClick={handleSubmit}>Log in</button>
      </div>
    </div>
  );
}

export default Login;
