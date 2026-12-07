#!/bin/bash

# Script khởi tạo MongoDB Replica Set và tạo databases
echo "Khởi tạo MongoDB Replica Set..."

mongosh << 'EOF'
var config = {
    "_id": "rs0",
    "version": 1,
    "members": [
        {
            "_id": 0,
            "host": "mongodb:27017",
            "priority": 1
        }
    ]
};
rs.initiate(config, { force: true });
rs.status();

// Tạo databases
db = db.getSiblingDB("pcms");
db.createUser({
    user: "pcms_user",
    pwd: process.env.PCMS_MONGO_PASSWORD,
    roles: [
        {
            role: "readWrite",
            db: "pcms"
        }
    ]
});

db.createCollection("init");
EOF

echo "MongoDB Replica Set initialization completed!"
