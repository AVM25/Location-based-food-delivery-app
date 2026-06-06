const AUTH_API = 'http://localhost:3000/api/auth';

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordRules = [
  { label: 'Minimum 8 characters', test: (value) => value.length >= 8 },
  { label: 'One uppercase letter', test: (value) => /[A-Z]/.test(value) },
  { label: 'One lowercase letter', test: (value) => /[a-z]/.test(value) },
  { label: 'One number', test: (value) => /[0-9]/.test(value) },
  { label: 'One special character', test: (value) => /[^A-Za-z0-9]/.test(value) }
];

export function renderAuth(container) {
  container.innerHTML = `
    <main class="page-shell auth-shell">
      <section class="auth-card">
        <div class="brand-group">
          <div class="brand-mark">FD</div>
          <div>
            <h1 class="brand-title">Food Delivery</h1>
            <p class="brand-subtitle">Secure access to your delivery dashboard</p>
          </div>
        </div>

        <div class="view-header">
          <div>
            <h2 class="view-title">Welcome Back</h2>
            <p class="view-copy">Sign in to continue to your account</p>
          </div>
          <button id="theme-toggle" type="button" class="theme-toggle" aria-label="Toggle color mode">🌙</button>
        </div>

        <div id="auth-message" class="alert" aria-live="polite"></div>
        <div id="auth-root"></div>
      </section>
    </main>
  `;

  const authMessage = document.getElementById('auth-message');
  const root = document.getElementById('auth-root');
  const themeToggle = document.getElementById('theme-toggle');

  let activeView = 'login';
  let otpTimer = 45;
  let otpInterval;

  function setMessage(text = '', type = 'info') {
    authMessage.textContent = text;
    authMessage.className = `alert ${type === 'error' ? 'alert-error' : type === 'success' ? 'alert-success' : 'alert'}`;
  }

  function setActiveTab(tab) {
    activeView = tab;
    setMessage('');
    if (tab === 'login') renderLogin(); else renderRegister();
  }

  function setFieldError(field, message) {
    const error = field.parentElement.querySelector('.field-error');
    if (error) error.textContent = message;
  }

  function validateEmail(value) {
    return emailRegex.test(value.trim());
  }

  function setPasswordFeedback(password) {
    const items = document.querySelectorAll('.password-rule');
    items.forEach((item, index) => {
      const pass = passwordRules[index].test(password);
      item.classList.toggle('passed', pass);
    });
  }

  function buildInput({ id, label, type, placeholder, icon, autocomplete, required = false }) {
    return `
      <label class="input-group" for="${id}">
        <span class="input-label">${label}${required ? ' *' : ''}</span>
        <div class="input-wrapper">
          ${icon ? `<span class="input-icon">${icon}</span>` : ''}
          <input id="${id}" name="${id}" type="${type}" placeholder="${placeholder}" autocomplete="${autocomplete}" ${required ? 'required' : ''} />
        </div>
        <span class="field-error" aria-live="polite"></span>
      </label>
    `;
  }

  function showPasswordToggle(passwordInput, button) {
    button.addEventListener('click', () => {
      const isVisible = passwordInput.type === 'text';
      passwordInput.type = isVisible ? 'password' : 'text';
      button.textContent = isVisible ? 'Show' : 'Hide';
      button.setAttribute('aria-label', isVisible ? 'Show password' : 'Hide password');
    });
  }

  function createDivider() {
    return '';
  }

  function renderLogin() {
    root.innerHTML = `
      <form id="login-form" class="auth-form" novalidate>
        ${buildInput({ id: 'email', label: 'Email Address', type: 'email', placeholder: 'Enter your email address', icon: '✉️', autocomplete: 'email', required: true })}
        <label class="input-group" for="password">
          <span class="input-label">Password *</span>
          <div class="input-wrapper">
            <span class="input-icon">🔒</span>
            <input id="password" name="password" type="password" placeholder="Enter your password" autocomplete="current-password" required />
            <button type="button" class="password-toggle" id="login-password-toggle">Show</button>
          </div>
          <span class="field-error" aria-live="polite"></span>
        </label>

        <div class="form-row space-between">
          <label class="checkbox-label"><input id="remember" name="remember" type="checkbox" /> Remember Me</label>
          <button type="button" class="link-button" id="forgot-link">Forgot Password?</button>
        </div>

        <button id="login-submit" type="submit" class="primary-btn">Sign In</button>
        ${createDivider()}

        <p class="account-copy">Don't have an account? <button type="button" class="link-button" id="switch-register">Create Account</button></p>
      </form>
    `;

    const form = document.getElementById('login-form');
    const passwordInput = document.getElementById('password');
    const passwordToggle = document.getElementById('login-password-toggle');
    const emailInput = document.getElementById('email');
    const forgotLink = document.getElementById('forgot-link');
    const switchRegister = document.getElementById('switch-register');

    showPasswordToggle(passwordInput, passwordToggle);

    showPasswordToggle(passwordInput, passwordToggle);

    emailInput.addEventListener('input', () => {
      const value = emailInput.value;
      setFieldError(emailInput, validateEmail(value) ? '' : 'Please enter a valid email address.');
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const email = emailInput.value.trim();
      const password = passwordInput.value;
      let valid = true;
      if (!email) { setFieldError(emailInput, 'Email is required.'); valid = false; }
      else if (!validateEmail(email)) { setFieldError(emailInput, 'Please enter a valid email address.'); valid = false; }
      if (!password) { setFieldError(passwordInput, 'Password is required.'); valid = false; }
      if (!valid) return;
      setMessage('Signing in…');
      const submitButton = document.getElementById('login-submit');
      submitButton.disabled = true;
      submitButton.textContent = 'Signing In...';

      try {
        const response = await fetch(`${AUTH_API}/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Invalid email or password.');
        localStorage.setItem('authToken', data.token);
        setMessage('Login successful. Redirecting…', 'success');
        setTimeout(() => { renderWelcome(data.user); }, 800);
      } catch (error) {
        setMessage(error.message || 'Invalid email or password.', 'error');
      } finally {
        submitButton.disabled = false;
        submitButton.textContent = 'Sign In';
      }
    });

    forgotLink.addEventListener('click', () => renderForgotPassword());
    switchRegister.addEventListener('click', () => setActiveTab('register'));
  }

  function renderRegister() {
    root.innerHTML = `
      <form id="register-form" class="auth-form" novalidate>
        ${buildInput({ id: 'fullname', label: 'Full Name', type: 'text', placeholder: 'Enter your full name', icon: '👤', autocomplete: 'name', required: true })}
        ${buildInput({ id: 'username', label: 'Username', type: 'text', placeholder: 'Choose a username', icon: '🆔', autocomplete: 'username', required: false })}
        ${buildInput({ id: 'email', label: 'Email Address', type: 'email', placeholder: 'Enter your email', icon: '✉️', autocomplete: 'email', required: true })}
        <label class="input-group" for="password">
          <span class="input-label">Password *</span>
          <div class="input-wrapper">
            <span class="input-icon">🔒</span>
            <input id="password" name="password" type="password" placeholder="Create a password" autocomplete="new-password" required />
            <button type="button" class="password-toggle" id="register-password-toggle">Show</button>
          </div>
          <span class="field-error" aria-live="polite"></span>
        </label>

        <div class="password-requirements" aria-live="polite">
          ${passwordRules.map(rule => `<div class="password-rule">${rule.label}</div>`).join('')}
        </div>

        <label class="input-group" for="confirmPassword">
          <span class="input-label">Confirm Password *</span>
          <div class="input-wrapper">
            <span class="input-icon">🔒</span>
            <input id="confirmPassword" name="confirmPassword" type="password" placeholder="Re-enter password" autocomplete="new-password" required />
          </div>
          <span class="field-error" aria-live="polite"></span>
        </label>

        <label class="checkbox-label"><input id="terms" name="terms" type="checkbox" /> I agree to the Terms of Service and Privacy Policy</label>

        <button id="register-submit" type="submit" class="primary-btn disabled" aria-disabled="true">Create Account</button>
        <div id="register-error" class="alert alert-error" aria-live="polite"></div>

        <p class="account-copy">Already have an account? <button type="button" class="link-button" id="switch-login">Sign In</button></p>
      </form>
    `;

    const form = document.getElementById('register-form');
    const fullname = document.getElementById('fullname');
    const username = document.getElementById('username');
    const email = document.getElementById('email');
    const password = document.getElementById('password');
    const confirmPassword = document.getElementById('confirmPassword');
    const terms = document.getElementById('terms');
    const submitButton = document.getElementById('register-submit');
    const registerError = document.getElementById('register-error');
    const switchLogin = document.getElementById('switch-login');
    const passwordToggle = document.getElementById('register-password-toggle');

    showPasswordToggle(password, passwordToggle);

    const validators = {
      fullname: () => fullname.value.trim().length >= 2,
      username: () => {
        const value = username.value.trim();
        return !value || /^[A-Za-z0-9]+$/.test(value);
      },
      email: () => validateEmail(email.value.trim()),
      password: () => passwordRules.every(rule => rule.test(password.value)),
      confirmPassword: () => confirmPassword.value === password.value,
      terms: () => terms.checked
    };

    function setRegisterError(message = '') {
      if (registerError) registerError.textContent = message;
    }

    function updateRegisterState() {
      setRegisterError('');
      const isValid = Object.values(validators).every((validator) => validator());

      setFieldError(fullname, fullname.value.trim().length >= 2 ? '' : 'Please enter your full name.');
      setFieldError(username, username.value.trim() === '' || /^[A-Za-z0-9]+$/.test(username.value) ? '' : 'Username must be alphanumeric with no spaces.');
      setFieldError(email, validateEmail(email.value.trim()) ? '' : 'Please enter a valid email address.');
      setPasswordFeedback(password.value);
      setFieldError(password, validators.password() ? '' : 'Password must meet all requirements.');
      setFieldError(confirmPassword, validators.confirmPassword() ? '' : 'Passwords must match.');

      submitButton.classList.toggle('disabled', !isValid);
      submitButton.setAttribute('aria-disabled', String(!isValid));
    }

    [fullname, username, email, password, confirmPassword, terms].forEach((field) => {
      field.addEventListener('input', updateRegisterState);
      field.addEventListener('change', updateRegisterState);
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      updateRegisterState();
      const isValid = Object.values(validators).every((validator) => validator());
      if (!isValid) {
        if (!validators.terms()) {
          setRegisterError('Please check the agreement checkbox to proceed.');
        } else if (!validators.confirmPassword()) {
          setRegisterError('Passwords do not match.');
        } else {
          setRegisterError('Details required.');
        }
        return;
      }
      setRegisterError('');
      setMessage('Creating account…');
      submitButton.disabled = true;
      submitButton.textContent = 'Creating Account...';

      try {
        const response = await fetch(`${AUTH_API}/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: fullname.value.trim(),
            email: email.value.trim(),
            password: password.value,
            username: username.value.trim() || undefined
          })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not create your account.');
        localStorage.setItem('authToken', data.token);
        setMessage('Account created successfully! Redirecting…', 'success');
        setTimeout(() => { renderWelcome(data.user); }, 900);
      } catch (error) {
        const message = error.message === 'Failed to fetch'
          ? 'Unable to connect to the authentication server. Please make sure the backend is running and try again.'
          : error.message || 'Could not create your account.';
        setMessage(message, 'error');
      } finally {
        submitButton.disabled = false;
        submitButton.textContent = 'Create Account';
      }
    });

    switchLogin.addEventListener('click', () => setActiveTab('login'));
  }

  function renderForgotPassword() {
    root.innerHTML = `
      <form id="forgot-form" class="auth-form" novalidate>
        <div class="section-header">
          <h2>Reset Password</h2>
          <p>Enter your email to receive a reset link</p>
        </div>
        ${buildInput({ id: 'resetEmail', label: 'Email Address', type: 'email', placeholder: 'Enter your registered email', icon: '✉️', autocomplete: 'email', required: true })}
        <button type="submit" class="primary-btn">Send Reset Link</button>
        <p class="account-copy"><button type="button" class="link-button" id="back-login">Back to Sign In</button></p>
      </form>
    `;

    const form = document.getElementById('forgot-form');
    const resetEmail = document.getElementById('resetEmail');
    const backLogin = document.getElementById('back-login');

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!validateEmail(resetEmail.value.trim())) {
        setFieldError(resetEmail, 'Please enter a valid email address.');
        return;
      }
      setMessage('Password reset instructions have been sent to your email.', 'success');
    });

    backLogin.addEventListener('click', () => setActiveTab('login'));
  }

  function renderResetPassword() {
    root.innerHTML = `
      <form id="update-form" class="auth-form" novalidate>
        <div class="section-header">
          <h2>Update Password</h2>
          <p>Enter a new password to continue</p>
        </div>
        <label class="input-group" for="newPassword">
          <span class="input-label">New Password</span>
          <div class="input-wrapper">
            <span class="input-icon">🔒</span>
            <input id="newPassword" name="newPassword" type="password" placeholder="Enter new password" autocomplete="new-password" required />
            <button type="button" class="password-toggle" id="reset-password-toggle">Show</button>
          </div>
          <span class="field-error" aria-live="polite"></span>
        </label>
        <label class="input-group" for="confirmNewPassword">
          <span class="input-label">Confirm Password</span>
          <div class="input-wrapper">
            <span class="input-icon">🔒</span>
            <input id="confirmNewPassword" name="confirmNewPassword" type="password" placeholder="Confirm new password" autocomplete="new-password" required />
          </div>
          <span class="field-error" aria-live="polite"></span>
        </label>
        <button type="submit" class="primary-btn">Update Password</button>
        <p class="account-copy"><button type="button" class="link-button" id="back-login-2">Back to Sign In</button></p>
      </form>
    `;

    const form = document.getElementById('update-form');
    const newPassword = document.getElementById('newPassword');
    const confirmNewPassword = document.getElementById('confirmNewPassword');
    const backLogin = document.getElementById('back-login-2');
    const passwordToggle = document.getElementById('reset-password-toggle');
    showPasswordToggle(newPassword, passwordToggle);

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      let valid = true;
      if (!passwordRules.every(rule => rule.test(newPassword.value))) {
        setFieldError(newPassword, 'Password must contain at least 8 characters, uppercase, lowercase, number, and symbol.');
        valid = false;
      }
      if (newPassword.value !== confirmNewPassword.value) {
        setFieldError(confirmNewPassword, 'Passwords must match.');
        valid = false;
      }
      if (!valid) return;
      setMessage('Your password has been updated successfully.', 'success');
    });

    backLogin.addEventListener('click', () => setActiveTab('login'));
  }

  function renderOtpVerification() {
    root.innerHTML = `
      <div class="auth-form">
        <div class="section-header">
          <h2>Verify Code</h2>
          <p>Enter the 6-digit code sent to your device</p>
        </div>
        <div class="otp-grid">
          ${Array.from({ length: 6 }).map((_, idx) => `<input inputmode="numeric" pattern="[0-9]*" maxlength="1" class="otp-input" id="otp-${idx}" aria-label="Digit ${idx + 1}" />`).join('')}
        </div>
        <button id="verify-otp" type="button" class="primary-btn">Verify Code</button>
        <div class="otp-footer">
          <button type="button" class="link-button" id="resend-code">Resend Code</button>
          <span id="otp-timer">Resend available in 00:45</span>
        </div>
      </div>
    `;

    const inputs = Array.from({ length: 6 }, (_, idx) => document.getElementById(`otp-${idx}`));
    const resendCode = document.getElementById('resend-code');
    const timer = document.getElementById('otp-timer');
    const verify = document.getElementById('verify-otp');

    inputs.forEach((input, index) => {
      input.addEventListener('input', () => {
        const value = input.value.replace(/[^0-9]/g, '');
        input.value = value;
        if (value && index < inputs.length - 1) inputs[index + 1].focus();
      });
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Backspace' && !input.value && index > 0) {
          inputs[index - 1].focus();
        }
      });
    });

    function updateTimer() {
      otpTimer -= 1;
      if (otpTimer <= 0) {
        timer.textContent = 'You can resend the code now.';
        resendCode.disabled = false;
        clearInterval(otpInterval);
        return;
      }
      const minutes = String(Math.floor(otpTimer / 60)).padStart(2, '0');
      const seconds = String(otpTimer % 60).padStart(2, '0');
      timer.textContent = `Resend available in ${minutes}:${seconds}`;
    }

    resendCode.disabled = true;
    otpTimer = 45;
    updateTimer();
    otpInterval = setInterval(updateTimer, 1000);

    resendCode.addEventListener('click', () => {
      setMessage('A new code has been sent.', 'success');
      resendCode.disabled = true;
      otpTimer = 45;
      updateTimer();
      otpInterval = setInterval(updateTimer, 1000);
    });

    verify.addEventListener('click', () => {
      const code = inputs.map((input) => input.value).join('');
      if (code.length < 6) {
        setMessage('Please enter the 6-digit code.', 'error');
        return;
      }
      setMessage('Verification successful. Redirecting…', 'success');
      setTimeout(() => renderWelcome({ name: 'User' }), 700);
    });
  }

  function renderWelcome(user) {
    root.innerHTML = `
      <div class="welcome-panel">
        <h2>Welcome, ${user.name || 'Guest'}!</h2>
        <p class="view-copy">Your account is ready. Continue to your dashboard when you are ready.</p>
        <button id="logout-button" class="primary-btn">Sign Out</button>
      </div>
    `;
    document.getElementById('logout-button').addEventListener('click', () => {
      localStorage.removeItem('authToken');
      setActiveTab('login');
    });
  }

  function applyTheme() {
    const savedTheme = localStorage.getItem('theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = savedTheme ? savedTheme === 'dark' : prefersDark;
    
    document.body.classList.remove('dark-mode', 'light-mode');
    if (isDark) {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.add('light-mode');
    }
    themeToggle.textContent = isDark ? '☀️' : '🌙';
  }

  themeToggle.addEventListener('click', () => {
    const isDark = document.body.classList.contains('dark-mode');
    document.body.classList.remove('dark-mode', 'light-mode');
    
    if (isDark) {
      document.body.classList.add('light-mode');
      localStorage.setItem('theme', 'light');
      themeToggle.textContent = '🌙';
    } else {
      document.body.classList.add('dark-mode');
      localStorage.setItem('theme', 'dark');
      themeToggle.textContent = '☀️';
    }
  });

  applyTheme();
  setActiveTab('login');
}
