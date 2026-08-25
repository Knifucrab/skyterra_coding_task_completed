"""The suite as it stands.

Everything here passes on a clean checkout. That is worth remembering while you
are working on task B.
"""


def test_areas_are_listed(client):
    response = client.get("/api/areas")
    assert response.status_code == 200
    names = {a["name"] for a in response.get_json()["areas"]}
    assert {"Platform", "Billing", "Legacy import"} <= names


def test_area_is_required(client):
    assert client.get("/api/tasks").status_code == 400


def test_tasks_are_scoped_to_their_area(client, area_ids):
    body = client.get(f"/api/tasks?area={area_ids['platform']}").get_json()
    titles = {t["title"] for t in body["tasks"]}
    assert titles == {"First", "Second"}


def test_tag_filter_selects_the_right_tasks(client, area_ids):
    body = client.get(
        f"/api/tasks?area={area_ids['platform']}&tag=backend"
    ).get_json()
    assert [t["title"] for t in body["tasks"]] == ["First"]


def test_tag_filter_that_matches_nothing(client, area_ids):
    body = client.get(
        f"/api/tasks?area={area_ids['platform']}&tag=nonsense"
    ).get_json()
    assert body["tasks"] == []


def test_a_task_is_created_in_the_area_it_names(client, area_ids):
    response = client.post("/api/tasks", json={
        "title": "Created by the suite",
        "area_id": area_ids["billing"],
    })
    assert response.status_code == 201
    assert response.get_json()["area_id"] == area_ids["billing"]


def test_title_is_required(client, area_ids):
    response = client.post("/api/tasks", json={
        "title": "   ",
        "area_id": area_ids["platform"],
    })
    assert response.status_code == 400


def test_an_area_that_does_not_exist_is_rejected(client):
    response = client.post("/api/tasks", json={
        "title": "Nowhere",
        "area_id": 999_999,
    })
    assert response.status_code == 400


def test_a_task_is_not_created_in_an_archived_area(client, area_ids):
    """`legacy` exists (unlike test_an_area_that_does_not_exist_is_rejected's
    999_999) but is archived. create_task's guard used to read
    `area is None or area.archived`; agent_patch.diff rewrote it to just
    `area is None`, so an archived-but-real area now passes silently.
    """
    response = client.post("/api/tasks", json={
        "title": "Should not land in a closed area",
        "area_id": area_ids["legacy"],
    })
    assert response.status_code == 400


def test_tag_count_matches_number_of_tasks_returned_when_tag_is_repeated(
    client, area_ids
):
    """A task carrying the same tag twice should still count once.

    ~4% of seeded rows do this (tags arrive from more than one source
    upstream, unde-duplicated). Before the fix, `count` summed occurrences of
    the tag string instead of counting matching tasks, so it disagreed with
    `len(tasks)` whenever a task had a duplicate.
    """
    client.post("/api/tasks", json={
        "title": "Tagged twice",
        "area_id": area_ids["platform"],
        "meta": {"tags": ["backend", "backend"]},
    })

    body = client.get(
        f"/api/tasks?area={area_ids['platform']}&tag=backend"
    ).get_json()

    assert body["count"] == len(body["tasks"])


def test_meta_round_trips(client, area_ids):
    response = client.post("/api/tasks", json={
        "title": "With meta",
        "area_id": area_ids["platform"],
        "meta": {"tags": ["perf"], "estimate": 3},
    })
    assert response.status_code == 201
    assert response.get_json()["meta"]["estimate"] == 3
