// The forms on Contact and Jobs send their answers to the same Google Forms the site used before, so replies land in the same place.
// Field names (entry.123) are Google's question ids, and each choice's value must match the wording in the Google Form exactly.
// Choices marked data-note aren't in the Google Form, so they are written into Additional Information instead.
document.querySelectorAll("form[data-google-form]").forEach((form) => {
  const status = form.querySelector(".form-status");
  const button = form.querySelector("[type=submit]");

  // links such as contact?method=onsite jobs?role=sales or contact?commercial=yes arrive with that choice already picked
  new URLSearchParams(location.search).forEach((value, key) => {
    const box = form.querySelector(`[data-pick="${CSS.escape(key + "-" + value)}"]`);
    if (box) box[box.tagName === "OPTION" ? "selected" : "checked"] = true;
  });

  const say = (text, isError) => {
    status.textContent = text;
    status.classList.toggle("is-error", !!isError);
  };

  // returns true when the field is fine, and otherwise writes what to fix under it
  const check = (field) => {
    const wrap = field.closest(".field");
    const value = field.value.trim();
    let message = "";
    if (field.required && !value) message = field.matches("select") ? "Please choose one." : "Please fill this in.";
    else if (field.type === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) message = "Please enter a full email address, like name@example.com.";
    let note = wrap.querySelector(".error");
    if (message && !note) {
      note = document.createElement("span");
      note.className = "error";
      note.id = (field.id || field.name.replace(".", "-")) + "-error";
      wrap.append(note);
    }
    if (note) { if (message) note.textContent = message; else note.remove(); }
    if (message) { field.setAttribute("aria-invalid", "true"); field.setAttribute("aria-describedby", note.id); }
    else { field.removeAttribute("aria-invalid"); field.removeAttribute("aria-describedby"); }
    return !message;
  };
  const fields = [...form.querySelectorAll("[required], [type=email]")];
  form.addEventListener("input", (e) => { if (e.target.closest(".field")?.querySelector(".error")) check(e.target); });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const wrong = fields.filter((f) => !check(f));
    if (wrong.length) { say(""); wrong[0].focus(); return; }

    const body = new URLSearchParams();
    const notes = [...form.querySelectorAll("[data-note]:checked")].map((n) => n.dataset.note);
    for (const [name, value] of new FormData(form)) {
      if (!name.startsWith("entry.") || !value.trim()) continue;
      const input = form.querySelector(`[name="${name}"]`);
      if (input.type === "date") { // Google takes a date as three answers
        const [y, m, d] = value.split("-");
        body.append(name + "_year", y); body.append(name + "_month", +m); body.append(name + "_day", +d);
      } else body.append(name, value.trim());
    }
    if (notes.length) {
      const extra = form.dataset.notes;
      body.set(extra, [...notes, body.get(extra)].filter(Boolean).join("\n"));
    }
    body.append("pageHistory", form.dataset.pages);

    if (form.querySelector(".trap").value) return; // only bots fill this in
    button.disabled = true;
    say("Sending…");
    try {
      // Google's reply can't be read from another site, so this only knows that the answers went out
      await fetch(form.dataset.googleForm, { method: "POST", mode: "no-cors", body, signal: AbortSignal.timeout(15000) });
      form.reset();
      say(form.dataset.success);
    } catch {
      say("That didn’t send. Check your connection and try again, or email blindcleanersco@gmail.com.", true);
    }
    button.disabled = false;
  });
});
