// Progressively enhance the existing Django inputs. The forms work without JS.
function enhanceAccount() {
  const panel = document.querySelector(".iq-panel");
  if (!panel || panel.dataset.enhanced) return;
  panel.dataset.enhanced = "true";

  for (const input of panel.querySelectorAll('input[type="password"]')) {
    const label = input.labels[0].textContent.trim();
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "iq-peek";
    toggle.setAttribute("aria-controls", input.id);
    toggle.setAttribute("aria-label", "Show " + label.toLowerCase());
    toggle.setAttribute("aria-pressed", "false");
    toggle.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"
        stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
      <path d="M2 12Q6 5 12 5T22 12Q18 19 12 19T2 12Z"/>
      <circle cx="12" cy="12" r="3.3"/>
      <path class="iq-strike" d="M3 3L21 21"/>
    </svg>`;
    toggle.addEventListener("click", () => {
      const reveal = input.type === "password";
      input.type = reveal ? "text" : "password";
      toggle.setAttribute("aria-pressed", String(reveal));
    });
    input.classList.add("iq-secret");
    input.after(toggle);
  }

  const first = panel.querySelector('[name="password1"], [name="new_password1"]');
  const repeat = panel.querySelector('[name="password2"], [name="new_password2"]');
  if (first && repeat) {
    const check = () => {
      const mismatch = repeat.value.length && repeat.value !== first.value;
      repeat.setCustomValidity(mismatch ? "The passwords must match." : "");
    };
    first.addEventListener("input", check);
    repeat.addEventListener("input", check);
  }

  const invalid = panel.querySelector('[aria-invalid="true"]');
  if (invalid) invalid.focus();
}
document.addEventListener("inquest:account", enhanceAccount);
enhanceAccount();
