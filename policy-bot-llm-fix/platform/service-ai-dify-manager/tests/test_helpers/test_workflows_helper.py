"""Tests for workflows helpers."""

import pytest

from app.helpers.workflows import (
    PLACEHOLDER,
    detect_required,
    extract_nodes_ref,
    headers_has_placeholder,
    parse_and_validate_yaml,
    reduce_node_results,
    replace_in_headers,
    unique_nonempty,
    write_nodes,
)


class TestWorkflowHelpers:
    """Tests for workflow helper functions."""

    def test_replace_in_headers_on_string(self):
        """Test replacing placeholders in headers (string input)."""
        s = f"Authorization: Bearer {PLACEHOLDER}"
        out = replace_in_headers(s, "TOK123")
        assert out == "Authorization: Bearer TOK123"

    def test_replace_in_headers_on_dict_mixed_types(self):
        """Test replacing placeholders in headers (dict input with mixed types)."""
        headers = {
            "Authorization": f"Bearer {PLACEHOLDER}",
            "X-Int": 42,
            "X-None": None,
            "X-List": [f"a {PLACEHOLDER} b"],  # not touched (non-str)
        }
        out = replace_in_headers(headers, "TOK456")
        assert out["Authorization"] == "Bearer TOK456"
        assert out["X-Int"] == 42
        assert out["X-None"] is None
        assert out["X-List"] == ["a {PLACEHOLDER_ACCESS_KEY} b"]  # unchanged

    def test_replace_in_headers_when_no_placeholder(self):
        """Test replacing headers when no placeholder is present."""
        headers = {"Authorization": "Bearer abc"}
        assert replace_in_headers(headers, "TOK") == headers  # identity

    def test_replace_in_headers_other_types_passthrough(self):
        """Test replacing headers when input is not a string or dict."""
        original = ["not", "a", "dict", "or", "str"]
        assert replace_in_headers(original, "TOK") is original

    def test_headers_has_placeholder_string_true(self):
        """Test headers has placeholder (string input)."""
        s = f"Bearer {PLACEHOLDER}"
        assert headers_has_placeholder(s) is True

    def test_headers_has_placeholder_dict_true_when_any_value_contains(self):
        """Test headers has placeholder (dict input with mixed types)."""
        headers = {"A": "nope", "B": f"token {PLACEHOLDER}"}
        assert headers_has_placeholder(headers) is True

    def test_headers_has_placeholder_false_for_mixed_non_strings(self):
        """Test headers has placeholder (dict input with mixed types)."""
        headers = {"A": 1, "B": None, "C": ["x", PLACEHOLDER]}
        assert headers_has_placeholder(headers) is False

    def test_headers_has_placeholder_false_for_non_str_non_dict(self):
        """Test headers has placeholder (non-str non-dict input)."""
        assert headers_has_placeholder(None) is False
        assert headers_has_placeholder([]) is False

    def test_unique_nonempty_dedup_preserve_order_drop_falsy(self):
        """Test unique_nonempty drops falsy values and preserves order."""
        seq = ["a", "", "b", None, "a", "c", 0, "b", "d"]
        # Drops "", None, 0; preserves first occurrence order
        assert unique_nonempty(seq) == ["a", "b", "c", "d"]

    def test_detect_required_list_true(self):
        """Test detecting required fields in a list of variables."""
        vars_list = [{"name": "x", "required": False}, {"name": "y", "required": True}]
        assert detect_required(vars_list) is True

    def test_detect_required_dict_true(self):
        """Test detecting required fields in a dict of variables."""
        vars_dict = {
            "x": {"required": False},
            "y": {"required": True},
            "z": {"required": 1},  # not strictly True
        }
        assert detect_required(vars_dict) is True

    def test_detect_required_false_cases(self):
        """Test detecting required fields in false cases."""
        assert detect_required([]) is False
        assert detect_required({}) is False
        assert detect_required([{"name": "x"}]) is False
        assert detect_required("not-a-collection") is False

    def test_parse_and_validate_yaml_happy(self):
        """Test parsing and validating YAML successfully."""
        yaml_str = """
        app:
          name: A
        workflow:
          nodes: []
        """
        dsl = parse_and_validate_yaml(yaml_str)
        assert isinstance(dsl, dict)
        assert "workflow" in dsl

    def test_parse_and_validate_yaml_non_dict_raises(self):
        """Test parsing and validating YAML raises for non-dict."""
        with pytest.raises(ValueError, match="Parsed YAML is not a dictionary"):
            parse_and_validate_yaml('"just a string"')

    def test_parse_and_validate_yaml_missing_workflow_raises(self):
        """Test parsing and validating YAML raises for missing workflow."""
        yaml_str = "app:\n  name: A\n"
        with pytest.raises(ValueError, match="YAML must contain a 'workflow' root key"):
            parse_and_validate_yaml(yaml_str)

    def test_extract_nodes_ref_from_workflow_nodes(self):
        """Test extracting nodes reference from workflow nodes."""
        dsl = {"workflow": {"nodes": [{"id": 1}, {"id": 2}]}}
        nodes, path = extract_nodes_ref(dsl)
        assert nodes == [{"id": 1}, {"id": 2}]
        assert path == ["workflow", "nodes"]

    def test_extract_nodes_ref_from_workflow_graph_nodes(self):
        """Test extracting nodes reference from workflow graph nodes."""
        dsl = {"workflow": {"graph": {"nodes": [{"id": "a"}]}}}
        nodes, path = extract_nodes_ref(dsl)
        assert nodes == [{"id": "a"}]
        assert path == ["workflow", "graph", "nodes"]

    def test_extract_nodes_ref_raises_when_not_list(self):
        """Test extracting nodes reference raises when not a list."""
        dsl = {"workflow": {"nodes": {"id": 1}}}  # nodes isn’t a list
        with pytest.raises(ValueError, match="DSL 'nodes' is not a list"):
            extract_nodes_ref(dsl)

    def test_reduce_node_results_happy(self):
        """Test reducing node results successfully."""
        # tuples: (idx, updated_node, found_required, replaced_count)
        results = [
            (1, {"id": 2, "data": "b"}, False, 0),
            (0, {"id": 1, "data": "a"}, True, 2),
        ]
        ordered, has_required, replacements = reduce_node_results(results)
        assert ordered == [
            {"id": 1, "data": "a"},
            {"id": 2, "data": "b"},
        ]
        assert has_required is True
        assert replacements == 2

    def test_reduce_node_results_empty(self):
        """Test reducing node results with no input."""
        ordered, has_required, replacements = reduce_node_results([])
        assert ordered == []
        assert has_required is False
        assert replacements == 0

    # ---------- write_nodes ----------
    def test_write_nodes_updates_in_place(self):
        """Test writing nodes updates the DSL in place."""
        dsl = {"workflow": {"graph": {"nodes": [{"id": 1}]}}}
        new_nodes = [{"id": 10}, {"id": 11}]
        write_nodes(dsl, ["workflow", "graph", "nodes"], new_nodes)
        assert dsl["workflow"]["graph"]["nodes"] == new_nodes
