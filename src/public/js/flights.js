$(function () {
    const $form = $("#flight-form");

    /** CREATE: empty form **/
    $("#new-flight-btn").on("click", function () {
        $form.get(0).reset();
        $form.attr("action", "/admin/flight/create");
        $form.find(".form-title").text("New flight");
        $form.find(".submit-text").text("Create");
        $form.find(".images-label").text("Images * (max 5)");
        $form.data("mode", "create");
        $form.slideDown();
    });

    $("#cancel-btn").on("click", () => $form.slideUp());

    /** EDIT: the same form, filled with the flight **/
    $(".edit-btn").on("click", function () {
        const id = $(this).data("id"),
            flight = $(this).data("flight");

        $form.get(0).reset();
        Object.keys(flight).forEach((key) => $form.find(`[name="${key}"]`).val(flight[key]));
        $form.attr("action", `/admin/flight/edit/${id}`);
        $form.find(".form-title").text(`Edit flight ${flight.flightNumber}`);
        $form.find(".submit-text").text("Save");
        $form.find(".images-label").text("New images (empty = keep old)");
        $form.data("mode", "edit");
        $form.slideDown();
        $("html, body").animate({ scrollTop: 0 }, 300);
    });

    /** DELETE: ask first **/
    $(".delete-btn").on("click", function () {
        const id = $(this).data("id"),
            name = $(this).data("name");
        if (!confirm(`Delete flight ${name}?`)) return;

        axios
            .post(`/admin/flight/delete/${id}`)
            .then((response) => {
                alert(response.data.data === "hidden"
                    ? "The flight has old bookings, so it was hidden (status DELETE)."
                    : "Flight deleted!");
                window.location.reload();
            })
            .catch((err) => alert(err.response?.data?.message ?? "Flight delete failed!"));
    });

    /** STATUS **/
    $(".flight-status").on("change", function (e) {
        const id = e.target.id,
            flightStatus = $(e.target).val();

        axios
            .post(`/admin/flight/${id}`, { flightStatus: flightStatus })
            .then((response) => {
                if (!response.data.data) return alert("Flight update failed!");
                $(e.target)
                    .removeClass("status-PAUSE status-PROCESS status-DELETE")
                    .addClass(`status-${flightStatus}`)
                    .blur();
            })
            .catch((err) => alert(err.response?.data?.message ?? "Flight update failed!"));
    });
});

function validateFlightForm() {
    const $form = $("#flight-form"),
        value = (name) => $form.find(`[name="${name}"]`).val();

    if (value("flightFrom").trim().toLowerCase() === value("flightTo").trim().toLowerCase()) {
        alert("Departure and arrival cities must be different!");
        return false;
    }
    if (value("arrivalAt") <= value("departureAt")) {
        alert("Arrival time must be after departure time!");
        return false;
    }
    const images = $(".flight-images").get(0).files.length;
    if ($form.data("mode") !== "edit" && images === 0) {
        alert("Please add at least one image!");
        return false;
    }
    if (images > 5) {
        alert("You can upload maximum 5 images!");
        return false;
    }
}
