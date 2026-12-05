$(function () {
    $(".member-image").on("change", function () {
        const file = this.files[0];
        if (!file) return;
        if (!["image/jpg", "image/jpeg", "image/png"].includes(file.type)) {
            alert("Please insert only jpg, jpeg or png!");
            this.value = "";
            return;
        }
        $(".upload-img-frame").attr("src", URL.createObjectURL(file)).prop("hidden", false);
    });
});

function validateSignupForm() {
    const memberNick = $(".member-nick").val(),
        memberPhone = $(".member-phone").val(),
        memberPassword = $(".member-password").val(),
        confirmPassword = $(".confirm-password").val();

    if (!memberNick || !memberPhone || !memberPassword || !confirmPassword) {
        alert("Please insert all required inputs!");
        return false;
    }
    if (memberPassword !== confirmPassword) {
        alert("Password differs, please check!");
        return false;
    }
    if (!$(".member-image").get(0).files[0]) {
        alert("Please insert agency logo!");
        return false;
    }
}
