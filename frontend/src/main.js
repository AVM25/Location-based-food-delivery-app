import './style.css';

const app = document.querySelector('#app');
app.innerHTML = `
  <main class="page-shell">
    <section class="hero-card">
      <h1>Location-Based Food Delivery</h1>
      <p>Fast, local delivery for your favorite meals.</p>
      <div class="info-grid">
        <div>
          <strong>Search</strong>
          <p>Find nearby restaurants by location.</p>
        </div>
        <div>
          <strong>Order</strong>
          <p>Select meals, customize delivery, and checkout fast.</p>
        </div>
      </div>
    </section>
  </main>
`;
