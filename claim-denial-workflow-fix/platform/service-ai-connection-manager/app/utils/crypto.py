"""Encryption and decryption utilities using Fernet symmetric encryption."""

from cryptography.fernet import Fernet, InvalidToken


class EncryptionManager:
    """Handle sensitive data using Fernet symmetric encryption."""

    def __init__(self, key: str):
        """Initialize the EncryptionManager with a Fernet key."""
        self.fernet = Fernet(key.encode())

    def encrypt(self, plaintext: str) -> str:
        """Encrypt the plaintext using the Fernet key."""
        return self.fernet.encrypt(plaintext.encode()).decode()

    def decrypt(self, ciphertext: str) -> str:
        """Decrypt the ciphertext using the Fernet key."""
        try:
            return self.fernet.decrypt(ciphertext.encode()).decode()
        except InvalidToken:
            raise ValueError(
                "Failed to decrypt field: invalid or corrupted data"
            ) from InvalidToken
