"""Tests for math local tools."""

import pytest


@pytest.mark.asyncio
async def test_multiply(registered_tools):
    """Test the multiply tool."""
    tools = await registered_tools()
    result = tools["multiply"].fn(a=3, b=4)
    assert result == 12


@pytest.mark.asyncio
async def test_add(registered_tools):
    """Test the add tool."""
    tools = await registered_tools()
    result = tools["add"].fn(a=10, b=5)
    assert result == 15


@pytest.mark.asyncio
async def test_subtract(registered_tools):
    """Test the subtract tool."""
    tools = await registered_tools()
    result = tools["subtract"].fn(a=10, b=7)
    assert result == 3


@pytest.mark.asyncio
async def test_divide_success(registered_tools):
    """Test the divide tool."""
    tools = await registered_tools()
    result = tools["divide"].fn(a=8, b=2)
    assert result == 4.0


@pytest.mark.asyncio
async def test_divide_by_zero(registered_tools):
    """Test divide by zero handling."""
    tools = await registered_tools()
    with pytest.raises(ValueError, match="Cannot divide by zero"):
        tools["divide"].fn(a=10, b=0)


@pytest.mark.asyncio
async def test_string_length(registered_tools):
    """Test the string_length tool."""
    tools = await registered_tools()
    result = tools["string_length"].fn(text="hello")
    assert result == 5


@pytest.mark.asyncio
async def test_reverse_string(registered_tools):
    """Test the string_reverser tool."""
    tools = await registered_tools()
    result = tools["string_reverser"].fn(text="hello")
    assert result == "olleh"
