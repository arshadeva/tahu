plugins {
    id("com.android.application")
}

android {
    namespace = "com.fs26.futsal"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.fs26.futsal"
        minSdk = 24
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // ditandatangani kunci debug supaya APK langsung bisa dipasang
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    // file game (.js/.css/.jpg) jangan dikompres ulang
    androidResources {
        noCompress += listOf("js", "css", "html", "png", "jpg")
    }

    lint {
        abortOnError = false
        checkReleaseBuilds = false
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.11.0")
}
