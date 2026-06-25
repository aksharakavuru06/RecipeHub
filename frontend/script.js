// ── CONFIG ─────────────────────────────────────────────────────
const API_BASE = "http://localhost:5000";

let allRecipes     = [];
let activeCategory = "All";
let imageMode      = "url";
let currentRecipeId = null;

// ── IMAGE TOGGLE ───────────────────────────────────────────────
function toggleImageMode(mode) {
  imageMode = mode;
  const urlEl  = document.getElementById("recipeImage");
  const fileEl = document.getElementById("recipeImageFile");
  const urlBtn = document.getElementById("imgUrlToggle");
  const filBtn = document.getElementById("imgFileToggle");

  if (mode === "url") {
    urlEl.style.display  = "block";
    fileEl.style.display = "none";
    urlBtn.style.background  = "#6c63ff";
    filBtn.style.background  = "#333";
  } else {
    urlEl.style.display  = "none";
    fileEl.style.display = "block";
    filBtn.style.background  = "#6c63ff";
    urlBtn.style.background  = "#333";
  }
  const prev = document.getElementById("imagePreview");
  if (prev) { prev.style.display = "none"; prev.src = ""; }
}

function previewImage() {
  const url  = document.getElementById("recipeImage").value.trim();
  const prev = document.getElementById("imagePreview");
  if (url) { prev.src = url; prev.style.display = "block"; prev.onerror = () => prev.style.display = "none"; }
  else     { prev.style.display = "none"; }
}

function previewImageFile(input) {
  const prev = document.getElementById("imagePreview");
  if (input.files && input.files[0]) {
    const r = new FileReader();
    r.onload = e => { prev.src = e.target.result; prev.style.display = "block"; };
    r.readAsDataURL(input.files[0]);
  }
}

// ── FETCH RECIPES ──────────────────────────────────────────────
async function fetchRecipes() {
  const grid = document.querySelector(".recipe-grid");
  try {
    const res = await fetch(API_BASE + "/recipes");
    if (!res.ok) throw new Error("HTTP " + res.status);
    allRecipes = await res.json();
    applyFilters();
  } catch (err) {
    if (grid) grid.innerHTML = `<div class="no-recipes"><i class="fas fa-plug" style="color:#ef4444;font-size:40px"></i><p style="color:#ef4444;margin-top:12px">Cannot connect to server.<br>Make sure backend is running and open <strong>http://localhost:5000</strong></p></div>`;
  }
}

// ── FILTERS ────────────────────────────────────────────────────
function applyFilters() {
  const q = (document.getElementById("searchInput").value || "").toLowerCase().trim();
  const filtered = allRecipes.filter(r => {
    const cat  = activeCategory === "All" || r.category === activeCategory;
    const srch = !q || r.name.toLowerCase().includes(q) || (r.author||"").toLowerCase().includes(q) || (r.ingredients||"").toLowerCase().includes(q);
    return cat && srch;
  });
  renderCards(filtered);
}

// ── RENDER CARDS ───────────────────────────────────────────────
function renderCards(recipes) {
  const grid = document.querySelector(".recipe-grid");
  grid.innerHTML = "";

  if (!recipes.length) {
    grid.innerHTML = `<div class="no-recipes"><i class="fas fa-utensils"></i><p>No recipes yet. Add one below!</p></div>`;
    return;
  }

  const favs = JSON.parse(localStorage.getItem("rh_favs") || "[]");
  recipes.forEach(recipe => {
    const isFav = favs.includes(recipe._id);
    const card  = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <div class="card-img-wrapper">
        <span class="card-category-tag">${recipe.category}</span>
        <img src="${recipe.image}" alt="${recipe.name}"
             onerror="this.src='https://images.unsplash.com/photo-1495521821757-a1efb6729352?auto=format&fit=crop&w=800&q=80'">
      </div>
      <div class="content">
        <div class="card-info">
          <h3>${recipe.name}</h3>
          <p><i class="fas fa-user-circle"></i> By ${recipe.author}</p>
          <p><i class="fas fa-tag"></i> ${recipe.category}</p>
        </div>
        <div class="card-buttons">
          <button class="view-btn"><i class="fas fa-eye"></i> View Recipe</button>
          <button class="favorite ${isFav ? "active" : ""}"><i class="fas fa-heart"></i></button>
        </div>
      </div>`;
    card.querySelector(".view-btn").addEventListener("click", () => openModal(recipe._id));
    card.querySelector(".favorite").addEventListener("click", e => toggleFav(e, recipe._id));
    grid.appendChild(card);
  });
}

// ── FAVORITES ──────────────────────────────────────────────────
function toggleFav(e, id) {
  let favs = JSON.parse(localStorage.getItem("rh_favs") || "[]");
  if (favs.includes(id)) { favs = favs.filter(f => f !== id); e.currentTarget.classList.remove("active"); }
  else                   { favs.push(id); e.currentTarget.classList.add("active"); }
  localStorage.setItem("rh_favs", JSON.stringify(favs));
}

// ── VIEW MODAL ─────────────────────────────────────────────────
function openModal(id) {
  const recipe = allRecipes.find(r => r._id === id);
  if (!recipe) return;
  currentRecipeId = id;

  document.getElementById("recipeTitle").textContent   = recipe.name;
  document.getElementById("recipeAuthor").innerHTML    = `<i class="fas fa-user"></i> By ${recipe.author}`;
  document.getElementById("recipeAuthorBio").innerHTML = `<i class="fas fa-info-circle"></i> ${recipe.authorBio}`;

  const box = document.getElementById("modalVideoContainer");
  if (recipe.video && recipe.video.trim()) {
    box.innerHTML = `<video controls width="100%" style="border-radius:12px" preload="metadata"><source src="${recipe.video}" type="video/mp4">Browser doesn't support video.</video>`;
  } else {
    box.innerHTML = `<img src="${recipe.image}" alt="${recipe.name}" style="width:100%;height:100%;object-fit:cover;border-radius:12px" onerror="this.src='https://images.unsplash.com/photo-1495521821757-a1efb6729352?auto=format&fit=crop&w=800&q=80'">`;
  }

  const ing = document.getElementById("recipeIngredientsList");
  ing.innerHTML = "";
  (recipe.ingredients || "").split("\n").filter(x => x.trim()).forEach(item => { const li = document.createElement("li"); li.textContent = item.trim(); ing.appendChild(li); });

  const stp = document.getElementById("recipeStepsList");
  stp.innerHTML = "";
  (recipe.steps || "").split("\n").filter(x => x.trim()).forEach(item => { const li = document.createElement("li"); li.textContent = item.trim(); stp.appendChild(li); });

  document.getElementById("recipeModal").style.display = "block";
}

// ── ADD RECIPE ─────────────────────────────────────────────────
document.getElementById("recipeForm").addEventListener("submit", async function(e) {
  e.preventDefault();

  const btn     = document.getElementById("addRecipeSubmitBtn");
  const btnText = btn.querySelector(".btn-text");
  const loader  = btn.querySelector(".loader");

  const name        = document.getElementById("recipeName").value.trim();
  const author      = document.getElementById("author").value.trim();
  const authorBio   = document.getElementById("authorBio").value.trim();
  const category    = document.getElementById("recipeCategory").value;
  const ingredients = document.getElementById("recipeIngredients").value.trim();
  const steps       = document.getElementById("recipeSteps").value.trim();
  const videoFile   = document.getElementById("recipeVideo").files[0];
  const imageFile   = document.getElementById("recipeImageFile").files[0];

  // Client-side validation
  if (!name)        { alert("Please enter Recipe Name");   return; }
  if (!author)      { alert("Please enter Your Name");     return; }
  if (!authorBio)   { alert("Please enter Bio/Title");     return; }
  if (!category)    { alert("Please select a Category");   return; }
  if (!ingredients) { alert("Please enter Ingredients");   return; }
  if (!steps)       { alert("Please enter Steps");         return; }

  btn.disabled = true;
  btnText.style.display = "none";
  loader.style.display  = "inline-block";

  try {
    // STEP 1 — Image
    let imageUrl = "";
    if (imageMode === "file" && imageFile) {
      const fd = new FormData();
      fd.append("image", imageFile);
      const r = await fetch(API_BASE + "/uploadImage", { method: "POST", body: fd });
      const d = await r.json();
      if (!r.ok) throw new Error("Image upload failed: " + (d.error || r.status));
      imageUrl = d.imageUrl;
    } else {
      imageUrl = document.getElementById("recipeImage").value.trim();
      if (!imageUrl) { throw new Error("Please paste an image URL or switch to Upload File mode."); }
    }

    // STEP 2 — Video (optional)
    let videoUrl = "";
    if (videoFile) {
      const fd = new FormData();
      fd.append("video", videoFile);
      const r = await fetch(API_BASE + "/uploadVideo", { method: "POST", body: fd });
      const d = await r.json();
      if (!r.ok) throw new Error("Video upload failed: " + (d.error || r.status));
      videoUrl = d.videoUrl;
    }

    // STEP 3 — Save recipe
    const payload = { name, author, authorBio, category, image: imageUrl, video: videoUrl, ingredients, steps };
    const res = await fetch(API_BASE + "/addRecipe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error("Save failed: " + (data.error || res.status));

    alert("✅ Recipe Added Successfully!");
    e.target.reset();
    toggleImageMode("url");
    document.getElementById("imagePreview").style.display = "none";
    await fetchRecipes();
    document.getElementById("recipes").scrollIntoView({ behavior: "smooth" });

  } catch (err) {
    alert("❌ ERROR: " + err.message);
    console.error(err);
  } finally {
    btn.disabled = false;
    btnText.style.display = "inline";
    loader.style.display  = "none";
  }
});

// ── DELETE ─────────────────────────────────────────────────────
document.getElementById("deleteRecipeBtn").addEventListener("click", async () => {
  if (!currentRecipeId) return;
  if (!confirm("Delete this recipe permanently?")) return;
  try {
    const res = await fetch(API_BASE + "/recipe/" + currentRecipeId, { method: "DELETE" });
    const d   = await res.json();
    if (!res.ok) throw new Error(d.error);
    alert("Deleted!");
    document.getElementById("recipeModal").style.display = "none";
    await fetchRecipes();
  } catch (err) { alert("Delete failed: " + err.message); }
});

// ── EDIT ───────────────────────────────────────────────────────
document.getElementById("editRecipeBtn").addEventListener("click", () => {
  const recipe = allRecipes.find(r => r._id === currentRecipeId);
  if (!recipe) return;
  document.getElementById("editRecipeId").value          = recipe._id;
  document.getElementById("editRecipeName").value        = recipe.name;
  document.getElementById("editAuthor").value            = recipe.author;
  document.getElementById("editAuthorBio").value         = recipe.authorBio;
  document.getElementById("editRecipeCategory").value    = recipe.category;
  document.getElementById("editRecipeImage").value       = recipe.image;
  document.getElementById("editRecipeIngredients").value = recipe.ingredients;
  document.getElementById("editRecipeSteps").value       = recipe.steps;
  document.getElementById("recipeModal").style.display   = "none";
  document.getElementById("editModal").style.display     = "block";
});

document.getElementById("editForm").addEventListener("submit", async function(e) {
  e.preventDefault();
  const id          = document.getElementById("editRecipeId").value;
  const name        = document.getElementById("editRecipeName").value.trim();
  const author      = document.getElementById("editAuthor").value.trim();
  const authorBio   = document.getElementById("editAuthorBio").value.trim();
  const category    = document.getElementById("editRecipeCategory").value;
  const image       = document.getElementById("editRecipeImage").value.trim();
  const ingredients = document.getElementById("editRecipeIngredients").value.trim();
  const steps       = document.getElementById("editRecipeSteps").value.trim();
  const videoFile   = document.getElementById("editRecipeVideo").files[0];

  const btn = e.target.querySelector(".btn-submit");
  btn.disabled = true; btn.textContent = "Updating...";

  try {
    const recipe = allRecipes.find(r => r._id === id);
    let videoUrl = recipe ? (recipe.video || "") : "";

    if (videoFile) {
      const fd = new FormData();
      fd.append("video", videoFile);
      const r = await fetch(API_BASE + "/uploadVideo", { method: "POST", body: fd });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Video upload failed");
      videoUrl = d.videoUrl;
    }

    const res = await fetch(API_BASE + "/recipe/" + id, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, author, authorBio, category, image, video: videoUrl, ingredients, steps })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    alert("✅ Updated!");
    document.getElementById("editModal").style.display = "none";
    await fetchRecipes();
  } catch (err) {
    alert("Update failed: " + err.message);
  } finally {
    btn.disabled = false; btn.textContent = "Update Recipe";
  }
});

// ── CLOSE MODALS ───────────────────────────────────────────────
document.getElementById("closeRecipeModal").addEventListener("click", () => document.getElementById("recipeModal").style.display = "none");
document.getElementById("closeEditModal").addEventListener("click",   () => document.getElementById("editModal").style.display   = "none");
window.addEventListener("click", e => {
  if (e.target === document.getElementById("recipeModal")) document.getElementById("recipeModal").style.display = "none";
  if (e.target === document.getElementById("editModal"))   document.getElementById("editModal").style.display   = "none";
});

// ── CATEGORY FILTERS ───────────────────────────────────────────
document.querySelectorAll(".category").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".category").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    activeCategory = btn.dataset.category;
    applyFilters();
  });
});

// ── SEARCH ────────────────────────────────────────────────────
document.getElementById("searchInput").addEventListener("input", applyFilters);
document.getElementById("searchBtn").addEventListener("click",  applyFilters);

// ── INIT ──────────────────────────────────────────────────────
toggleImageMode("url");
fetchRecipes();
