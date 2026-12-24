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


def test_repeated_editor_counts_once():
    assert count_words([(first, ["Ana", "Ana"])]) == ({"Ana": 15}, {}, {})


def test_unknown_editor_is_still_counted():
    wrote, edited, shared = count_words([(first, []), (first + " Bees help too.", ["Ben"])])
    assert wrote == {"unknown": 15, "Ben": 3}


def make_lines(ending):
    # 10 lines of 10 different words
    return [" ".join(f"word{line}{letter}" for letter in "abcdefghij") + ending for line in range(10)]


def test_replaced_bullet_goes_to_the_new_writer():
    old = make_lines("")
    new = old[:4] + ["one two three four five six seven eight nine ten"] + old[5:]
    wrote, edited, shared = count_words([("\n".join(old), ["Ana"]), ("\n".join(new), ["Ben"])])
    assert wrote == {"Ana": 90, "Ben": 10}
    assert edited == {}


def test_each_sentence_in_a_big_change_is_checked():
    old = make_lines(".")
    # one new word at the end of line 0, then line 1 completely rewritten
    new = old[:]
    new[0] = old[0].replace("word0j", "changed")
    new[1] = "one two three four five six seven eight nine ten."
    wrote, edited, shared = count_words([(" ".join(old), ["Ana"]), (" ".join(new), ["Ben"])])
    assert wrote == {"Ana": 90, "Ben": 10}
    assert edited == {"Ben": 1}


def test_moved_text_keeps_its_writer():
    old = make_lines(".")
    moved = old[5:] + old[:5]
    wrote, edited, shared = count_words([("\n".join(old), ["Ana"]), ("\n".join(moved), ["Ben"])])
    assert wrote == {"Ana": 100}


def test_undoing_a_delete_gives_the_text_back():
    text = "\n".join(make_lines("."))
    wrote, edited, shared = count_words([(text, ["Ana"]), ("", ["Ben"]), (text, ["Cy"])])
    assert wrote == {"Ana": 100}


def test_quote_after_full_stop_ends_the_sentence():
    old = 'The old farmer looked up and said "plants always need light." We wrote that down.'
    new = 'The old farmer looked up and said "plants always need light." Nobody believed it then.'
    wrote, edited, shared = count_words([(old, ["Ana"]), (new, ["Ben"])])
    assert wrote == {"Ana": 11, "Ben": 4}


def test_rewriting_a_sentence_slowly_adds_up():
    words = "a b c d e f g h i j k l".split()
    copies = [(" ".join(words), ["Ana"])]
    for i in range(12):
        words[i] = "new" + words[i]
        copies.append((" ".join(words), ["Ben"]))
    wrote, edited, shared = count_words(copies)
    # the first 2 changes are small, after that it is no longer Ana's sentence
    assert wrote == {"Ana": 2, "Ben": 10}
    assert edited == {"Ben": 2}
