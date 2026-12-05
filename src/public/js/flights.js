$(function () {
    $("#new-flight-btn").on("click", () => $("#new-flight-form").slideDown());
    $("#cancel-btn").on("click", () => $("#new-flight-form").slideUp());

    $(".flight-status").on("change", function (e) {
        const id = e.target.id,
            flightStatus = $(e.target).val();

        axios
            .post(`/admin/flight/${id}`, { flightStatus: flightStatus })
            .then((response) => {
                if (response.data.data) $(e.target).blur();
                else alert("Flight update failed!");
            })
            .catch((err) => {
                console.log(err);
                alert("Flight update failed!");
            });
    });
});

function validateFlightForm() {
    if ($(".flight-from").val().trim().toLowerCase() === $(".flight-to").val().trim().toLowerCase()) {
        alert("Departure and arrival cities must be different!");
        return false;
    }
    if ($(".arrival-at").val() <= $(".departure-at").val()) {
        alert("Arrival time must be after departure time!");
        return false;
    }
    if ($(".flight-images").get(0).files.length > 5) {
        alert("You can upload maximum 5 images!");
        return false;
    }
}
