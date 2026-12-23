from scoring.Contributions import count_words

first = "Plants need light. The roots take in water from the soil every day. They grow."
reworded = first.replace("take", "pull")


def test_one_writer():
    assert count_words([(first, ["Ana"])]) == ({"Ana": 15}, {}, {})


def test_empty_doc():
    assert count_words([]) == ({}, {}, {})


def test_new_sentence_goes_to_its_writer():
    wrote, edited, shared = count_words([(first, ["Ana"]), (first + " Bees help too.", ["Ben"])])
    assert wrote == {"Ana": 15, "Ben": 3}
    assert edited == {}


def test_small_rewording_keeps_the_writer():
    wrote, edited, shared = count_words([(first, ["Ana"]), (reworded, ["Ben"])])
    assert wrote == {"Ana": 15}
    assert edited == {"Ben": 1}


def test_big_rewrite_changes_the_writer():
    rewrite = "Plants need light. Leaves turn sunlight into food for the whole plant. They grow."
    wrote, edited, shared = count_words([(first, ["Ana"]), (rewrite, ["Ben"])])
    assert wrote == {"Ana": 6, "Ben": 8}
    assert edited == {}


def test_editing_your_own_words_is_not_extra():
    wrote, edited, shared = count_words([(first, ["Ana"]), (reworded, ["Ana"])])
    assert wrote == {"Ana": 15}
    assert edited == {}


def test_deleted_words_do_not_count():
    wrote, edited, shared = count_words([(first, ["Ana"]), (reworded, ["Ben"]), ("Plants need light.", ["Cy"])])
    assert wrote == {"Ana": 3}
    assert edited == {}


def test_writing_together_is_split():
    wrote, edited, shared = count_words([(first, ["Ana"]), (first + " Bees help too now.", ["Ana", "Ben"])])
    assert wrote == {"Ana": 17, "Ben": 2}
    assert shared == {"Ana": 2, "Ben": 2}


def test_editing_together_is_split():
    wrote, edited, shared = count_words([(first, ["Ana"]), (reworded, ["Ben", "Cy"])])
    assert wrote == {"Ana": 15}
    assert edited == {"Ben": 0.5, "Cy": 0.5}
