-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt

-keepclassmembers class kotlinx.serialization.json.** {
    *** Companion;
}
-keepclasseswithmembers class kotlinx.serialization.json.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class org.betterboard.app.data.model.**$$serializer { *; }
-keepclassmembers class org.betterboard.app.data.model.** {
    *** Companion;
}
-keepclasseswithmembers class org.betterboard.app.data.model.** {
    kotlinx.serialization.KSerializer serializer(...);
}
