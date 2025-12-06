import hashlib
salted = "dams_salt_password123_secure"
h = hashlib.sha256(salted.encode()).hexdigest()
print(h)
