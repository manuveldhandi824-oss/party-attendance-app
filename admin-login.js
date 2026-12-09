
/* ===================================
   SUPABASE CONFIGURATION
=================================== */

const SUPABASE_URL = "https://spugcjfgyhrxkdtefjdn.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Ed2Ka1kGLbyjizQlfUyitw_TtXwGRpZ";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);


/* ===================================
   POPUP FUNCTIONS
=================================== */

function openAdminLogin() {
    document.getElementById("adminPopup").classList.add("active");
    document.getElementById("loginId").focus();
}

function closeAdminLogin() {
    document.getElementById("adminPopup").classList.remove("active");

    document.getElementById("adminLoginForm").reset();

    document.getElementById("loginMessage").textContent = "";
}

function togglePassword() {
    const password = document.getElementById("adminPassword");
    const icon = document.getElementById("togglePassword");

    if (password.type === "password") {
        password.type = "text";
        icon.classList.replace("bi-eye", "bi-eye-slash");
    } else {
        password.type = "password";
        icon.classList.replace("bi-eye-slash", "bi-eye");
    }
}


/* ===================================
   LOGIN VALIDATION
=================================== */

document.getElementById("adminLoginForm")
    .addEventListener("submit", async function (event) {

        event.preventDefault();

        const loginId = document.getElementById("loginId").value.trim();
        const password = document.getElementById("adminPassword").value;

        const message = document.getElementById("loginMessage");
        const loginBtn = document.getElementById("loginBtn");

        message.textContent = "";
        message.className = "login-message";

        if (!loginId || !password) {
            message.textContent = "Please enter Login ID and Password.";
            message.classList.add("error");
            return;
        }

        loginBtn.disabled = true;
        loginBtn.querySelector("span").textContent = "Verifying...";

        try {

            /*
             * Login ID is the administrator's Supabase Auth email.
             */

            const { data, error } =
                await supabaseClient.auth.signInWithPassword({
                    email: loginId,
                    password: password
                });

            if (error) {
                throw error;
            }

            const user = data.user;

            /*
             * Verify administrator role in profiles table.
             * Expected columns: id, role
             */

            const { data: profile, error: profileError } =
                await supabaseClient
                    .from("profiles")
                    .select("role")
                    .eq("id", user.id)
                    .maybeSingle();

            if (profileError) {
                throw profileError;
            }

            if (!profile || profile.role !== "admin") {

                await supabaseClient.auth.signOut();

                throw new Error("You are not authorized as an administrator.");
            }

            message.textContent = "Login successful!";
            message.classList.add("success");

            /*
             * Redirect after successful admin verification.
             */

          /*  window.location.href = "admin-dashboard.html"; */
           window.location.href = "employee-master.html"; 

        } catch (error) {

            message.textContent =
                error.message === "Invalid login credentials"
                    ? "Invalid Login ID or Password."
                    : error.message || "Login failed. Please try again.";

            message.classList.add("error");

        } finally {

            loginBtn.disabled = false;
            loginBtn.querySelector("span").textContent = "Login";

        }

    });


/* ===================================
   CLOSE POPUP ON OUTSIDE CLICK
=================================== */

document.getElementById("adminPopup")
    .addEventListener("click", function (event) {

        if (event.target === this) {
            closeAdminLogin();
        }

    });


/* CLOSE USING ESCAPE KEY */

document.addEventListener("keydown", function (event) {

    if (event.key === "Escape") {
        closeAdminLogin();
    }

});
