const SUPABASE_URL = "https://spugcjfgyhrxkdtefjdn.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Ed2Ka1kGLbyjizQlfUyitw_TtXwGRpZ";



const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);
const employeeInput = document.getElementById("employeeId");
const emailInput = document.getElementById("emailId");
const errorMessage = document.getElementById("errorMessage");
const loginForm = document.getElementById("loginForm");

// Allow only one login field at a time
employeeInput.addEventListener("input", () => {
    emailInput.disabled = employeeInput.value.trim().length > 0;
    errorMessage.textContent = "";
});

emailInput.addEventListener("input", () => {
    employeeInput.disabled = emailInput.value.trim().length > 0;
    errorMessage.textContent = "";
});

// Login routing
loginForm.addEventListener("submit", function(e) {

    e.preventDefault();

    const employeeId = employeeInput.value.trim().toUpperCase();
    const emailId = emailInput.value.trim().toLowerCase();

    errorMessage.textContent = "";

    // OPTION 1: Employee ID login
    if (employeeId) {

        if (!/^LSPL-\d{4}$/.test(employeeId)) {
            errorMessage.textContent =
                "Invalid Employee ID. Use LSPL-1234 format.";
            return;
        }

        supabaseClient.rpc("validate_employee_id", {
            p_employee_id: employeeId
        })
        .then(({ data, error }) => {

            if (error) {
                console.error(error);
                errorMessage.textContent = "Database validation failed.";
                return;
            }

            if (data !== true) {
                errorMessage.textContent =
                    "Employee ID not found or inactive.";
                return;
            }

            // Employee exists - no email required
            window.location.href = "welcome.html";

        });

        return;
    }

    // OPTION 2: Email login
    if (emailId) {

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailId)) {
            errorMessage.textContent =
                "Please enter a valid Email ID.";
            return;
        }

        if (emailId.endsWith("@lorhanit.com")) {
            errorMessage.textContent =
                "Please use an email ID other than @lorhanit.com.";
            return;
        }

        window.location.href = "exam.html";
        return;
    }

    errorMessage.textContent =
        "Please enter Employee ID or Email ID.";

});