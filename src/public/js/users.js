$(function () {
    $(".member-status").on("change", function (e) {
        const id = e.target.id,
            memberStatus = $(e.target).val();

        axios
            .post("/admin/user/edit", { _id: id, memberStatus: memberStatus })
            .then((response) => {
                if (response.data.data)
                    $(e.target)
                        .removeClass("status-ACTIVE status-BLOCK status-DELETE")
                        .addClass(`status-${memberStatus}`)
                        .blur();
                else alert("User update failed!");
            })
            .catch((err) => {
                console.log(err);
                alert("User update failed!");
            });
    });
});
