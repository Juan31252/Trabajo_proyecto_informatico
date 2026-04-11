let editId = null;
const API = "";

function showScreen(screenId, clickedButton = null) {
  const user = localStorage.getItem("crm_user");

  if (!user && screenId !== "login" && screenId !== "signup") {
    alert("Debes iniciar sesión primero");
    screenId = "login";
  }

  document.querySelectorAll(".screen").forEach(screen => {
    screen.classList.remove("active");
  });

  const target = document.getElementById(screenId);
  if (target) {
    target.classList.add("active");
  }

  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.classList.remove("active");
  });

  if (clickedButton) {
    clickedButton.classList.add("active");
  }

  if (screenId === "list") loadClients();
  if (screenId === "dashboard") updateDashboard();
}

function checkLogin() {
  const user = localStorage.getItem("crm_user");

  if (!user) {
    showScreen("login");
  } else {
    const firstNavButton = document.querySelectorAll(".nav-btn")[0];
    showScreen("dashboard", firstNavButton);
  }
}

async function loginUser() {
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value.trim();

  if (!email || !password) {
    alert("Ingrese correo y contraseña");
    return;
  }

  try {
    const res = await fetch(`${API}/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        email,
        password
      })
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.detail || "Error al iniciar sesión");
    }

    localStorage.setItem("crm_user", JSON.stringify(data.user));
    alert("Bienvenido " + data.user.name);

    document.getElementById("loginEmail").value = "";
    document.getElementById("loginPassword").value = "";

    const firstNavButton = document.querySelectorAll(".nav-btn")[0];
    showScreen("dashboard", firstNavButton);
  } catch (error) {
    alert(error.message);
  }
}

async function registerUser() {
  const name = document.getElementById("userName").value.trim();
  const email = document.getElementById("userEmail").value.trim();
  const password = document.getElementById("userPassword").value.trim();

  if (!name || !email || !password) {
    alert("Todos los campos son obligatorios");
    return;
  }

  try {
    const res = await fetch(`${API}/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name,
        email,
        password
      })
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.detail || "Error registrando usuario");
    }

    alert("Registro exitoso");

    document.getElementById("userName").value = "";
    document.getElementById("userEmail").value = "";
    document.getElementById("userPassword").value = "";

    showScreen("login");
  } catch (error) {
    alert(error.message);
  }
}

async function saveClient() {
  const user = localStorage.getItem("crm_user");
  if (!user) {
    alert("Debes iniciar sesión primero");
    showScreen("login");
    return;
  }

  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("email").value.trim();
  const phone = document.getElementById("phone").value.trim();
  const segment = document.getElementById("segment").value;

  if (!name || !email || !phone) {
    alert("Todos los campos son obligatorios");
    return;
  }

  const data = { name, email, phone, segment };

  try {
    let response;

    if (editId) {
      response = await fetch(`${API}/clients/${editId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
      });
    } else {
      response = await fetch(`${API}/clients`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
      });
    }

    const responseData = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(responseData.detail || "No se pudo guardar el cliente");
    }

    alert(editId ? "Cliente actualizado correctamente" : "Cliente registrado correctamente");

    editId = null;
    clearForm();
    document.getElementById("formTitle").textContent = "Registrar cliente";

    await loadClients();
    await updateDashboard();

    const listButton = document.querySelectorAll(".nav-btn")[2];
    showScreen("list", listButton);
  } catch (error) {
    console.error(error);
    alert(error.message || "Ocurrió un error al guardar el cliente");
  }
}

function editClient(id, name, email, phone, segment) {
  const user = localStorage.getItem("crm_user");
  if (!user) {
    alert("Debes iniciar sesión primero");
    showScreen("login");
    return;
  }

  document.getElementById("name").value = name;
  document.getElementById("email").value = email;
  document.getElementById("phone").value = phone;
  document.getElementById("segment").value = segment;

  document.getElementById("formTitle").textContent = "Editar cliente";
  editId = id;

  const registerButton = document.querySelectorAll(".nav-btn")[1];
  showScreen("register", registerButton);
}

async function deleteClient(id) {
  const user = localStorage.getItem("crm_user");
  if (!user) {
    alert("Debes iniciar sesión primero");
    showScreen("login");
    return;
  }

  if (!confirm("¿Seguro que deseas eliminar este cliente?")) return;

  try {
    const response = await fetch(`${API}/clients/${id}`, {
      method: "DELETE"
    });

    const responseData = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(responseData.detail || "No se pudo eliminar el cliente");
    }

    alert("Cliente eliminado correctamente");
    await loadClients();
    await updateDashboard();
  } catch (error) {
    console.error(error);
    alert(error.message || "Ocurrió un error al eliminar el cliente");
  }
}

function clearForm() {
  document.getElementById("name").value = "";
  document.getElementById("email").value = "";
  document.getElementById("phone").value = "";
  document.getElementById("segment").value = "General";

  editId = null;
  document.getElementById("formTitle").textContent = "Registrar cliente";
}

function clearFilters() {
  const searchInput = document.getElementById("search");
  const segmentInput = document.getElementById("filterSegment");

  if (searchInput) searchInput.value = "";
  if (segmentInput) segmentInput.value = "";

  loadClients();
}

async function changeSegment(id, newSegment) {
  const user = localStorage.getItem("crm_user");
  if (!user) {
    alert("Debes iniciar sesión primero");
    showScreen("login");
    return;
  }

  try {
    const currentRow = [...document.querySelectorAll("#table tbody tr")].find(row => {
      const editButton = row.querySelector(".edit-btn");
      return editButton && editButton.getAttribute("data-id") === String(id);
    });

    let name = "";
    let email = "";
    let phone = "";

    if (currentRow) {
      const cells = currentRow.querySelectorAll("td");
      name = cells[0]?.textContent?.trim() || "";
      email = cells[1]?.textContent?.trim() || "";
      phone = cells[2]?.textContent?.trim() || "";
    }

    const res = await fetch(`${API}/clients/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        email,
        phone,
        segment: newSegment
      })
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(data.detail || "No se pudo actualizar el segmento");
    }

    loadClients();
  } catch (error) {
    console.error(error);
    alert(error.message || "Error actualizando segmento");
  }
}

async function loadClients() {
  const user = localStorage.getItem("crm_user");
  const tbody = document.querySelector("#table tbody");

  if (!tbody) return;

  if (!user) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align:center;color:#64748b;">
          Debes iniciar sesión para ver los clientes
        </td>
      </tr>
    `;
    return;
  }

  const searchInput = document.getElementById("search");
  const segmentInput = document.getElementById("filterSegment");

  const search = searchInput ? searchInput.value.trim() : "";
  const segment = segmentInput ? segmentInput.value : "";

  try {
    const res = await fetch(
      `${API}/clients?search=${encodeURIComponent(search)}&segment=${encodeURIComponent(segment)}`
    );

    if (!res.ok) {
      throw new Error("No se pudieron cargar los clientes");
    }

    const data = await res.json();
    tbody.innerHTML = "";

    if (data.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align:center;color:#64748b;">
            No hay clientes registrados
          </td>
        </tr>
      `;
      return;
    }

    data.forEach(c => {
      const tr = document.createElement("tr");

      tr.innerHTML = `
        <td>${escapeHtml(c.name)}</td>
        <td>${escapeHtml(c.email)}</td>
        <td>${escapeHtml(c.phone)}</td>
        <td>
          <select onchange="changeSegment(${c.id}, this.value)">
            <option value="General" ${c.segment === "General" ? "selected" : ""}>General</option>
            <option value="VIP" ${c.segment === "VIP" ? "selected" : ""}>VIP</option>
            <option value="Frecuente" ${c.segment === "Frecuente" ? "selected" : ""}>Frecuente</option>
          </select>
        </td>
        <td class="actions-cell">
          <button class="edit-btn purchase-btn" onclick="addPurchase(${c.id})">Compra</button>
          
          <button class="edit-btn history-btn" onclick="viewPurchases(${c.id}, '${safeJs(c.name)}')">Historial</button>


          <button
            class="edit-btn"
            data-id="${c.id}"
            onclick="editClient(${c.id}, '${safeJs(c.name)}', '${safeJs(c.email)}', '${safeJs(c.phone)}', '${safeJs(c.segment)}')"
          >
            Editar
          </button>
          <button class="delete-btn" onclick="deleteClient(${c.id})">
            Eliminar
          </button>
        </td>
      `;

      tbody.appendChild(tr);
    });
  } catch (error) {
    console.error(error);
    alert("Error cargando clientes");
  }
}

async function updateDashboard() {
  const totalElement = document.getElementById("totalClients");
  if (!totalElement) return;

  const user = localStorage.getItem("crm_user");
  if (!user) {
    totalElement.textContent = "0";
    return;
  }

  try {
    const res = await fetch(`${API}/clients`);

    if (!res.ok) {
      totalElement.textContent = "0";
      return;
    }

    const data = await res.json();
    totalElement.textContent = data.length;
  } catch (error) {
    console.error(error);
    totalElement.textContent = "0";
  }
}

function safeJs(value) {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'");
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function logout() {
  localStorage.removeItem("crm_user");
  alert("Sesión cerrada correctamente");

  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.classList.remove("active");
  });

  document.getElementById("loginEmail").value = "";
  document.getElementById("loginPassword").value = "";

  showScreen("login");
}


// Función de clasificación
async function addPurchase(clientId) {
  if (!confirm("¿Registrar una compra para este cliente?")) return;

  try {
    const res = await fetch(`${API}/purchases`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        client_id: clientId,
        amount: 1
      })
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.detail || "Error registrando compra");
    }

    alert("Compra registrada");

    loadClients();

  } catch (error) {
    console.error(error);
    alert(error.message);
  }
}


//Ver historial de compras
async function viewPurchases(clientId, clientName) {
  try {
    const res = await fetch(`${API}/purchases/${clientId}`);
    const data = await res.json();

    if (!res.ok) {
      throw new Error("Error cargando compras");
    }

    const tbody = document.getElementById("purchasesTable");
    const title = document.getElementById("clientName");

    tbody.innerHTML = "";
    title.textContent = "Cliente: " + clientName;

    if (data.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="2" style="text-align:center;color:#64748b;">
            No hay compras registradas
          </td>
        </tr>
      `;
    } else {
      data.forEach(p => {
        const tr = document.createElement("tr");

        tr.innerHTML = `
          <td>${new Date(p.date).toLocaleString()}</td>
          <td>${p.amount}</td>
        `;

        tbody.appendChild(tr);
      });
    }

    showScreen("purchases");

  } catch (error) {
    console.error(error);
    alert(error.message);
  }
}

checkLogin();
updateDashboard();